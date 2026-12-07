const prisma = require('../../config/database');
const config = require('../../config');
const ApiError = require('../../utils/ApiError');
const emailService = require('../../services/email.service');
const cacheService = require('../../services/cache.service');
const { sha256 } = require('../../utils/helpers');
const codes = require('./signingOtp');
const key = () => config.jwt.refreshSecret;
const rateError = (message) => new ApiError(429, message);
const signatureKey = (loanId,userId) => ({ loanId_userId: { loanId,userId } });

async function pendingLoan(tx, loanId, userId) {
  const rows = await tx.$queryRaw`SELECT id FROM "loan_agreements" WHERE id = ${loanId} FOR UPDATE`;
  if (!rows.length) throw ApiError.notFound('Loan agreement not found');
  const loan = await tx.loanAgreement.findUnique({ where: { id: loanId }, include: { participants: true } });
  if (!loan.participants.some(p => p.userId === userId)) throw ApiError.forbidden('You are not a participant in this agreement');
  if (loan.status !== 'PENDING_SIGNATURES') throw ApiError.badRequest('Agreement is not awaiting signatures');
  return loan;
}

class SignatureService {
  async requestOTP({ loanId, userId, ipAddress, userAgent }) {
    const development = config.env === 'development';
    if (!development && (!config.email.user || !config.email.pass)) throw ApiError.internal('Signing email delivery is not configured');
    const prepared = await prisma.$transaction(async tx => {
      const loan = await pendingLoan(tx,loanId,userId);
      const where = signatureKey(loanId,userId);
      const existing = await tx.digitalSignature.findUnique({ where });
      if (existing?.status === 'SIGNED') throw ApiError.conflict('You have already confirmed this agreement');
      const now = Date.now();
      const issuedAt = existing?.otpExpiresAt ? existing.otpExpiresAt.getTime() - codes.TTL_MS : 0;
      if (issuedAt && now - issuedAt < codes.RESEND_MS) throw rateError('Please wait 60 seconds between signing code requests');
      const recipient = await tx.user.findUnique({ where: { id: userId }, select: { email: true } });
      if (!recipient?.email) throw ApiError.notFound('Participant email not found');
      const code = codes.issue(key(),loanId,userId);
      const expires = new Date(now+codes.TTL_MS);
      const data = { otpHash: code.stored, otpExpiresAt: expires, status: 'OTP_SENT', ipAddress, userAgent };
      await tx.digitalSignature.upsert({ where, update: data, create: { loanId,userId,...data } });
      return { code, expires, email: recipient.email, number: loan.agreementNumber };
    });
    if (!development) {
      let delivered;
      try { delivered = await emailService.sendOTP(prepared.email,prepared.code.otp,prepared.number); } catch { delivered = null; }
      if (!delivered?.messageId || delivered.messageId.startsWith('mock-') || (Array.isArray(delivered.accepted) && !delivered.accepted.length)) {
        // Only revoke the code this request issued, never a newer code or a completed signature.
        await prisma.digitalSignature.updateMany({ where: { loanId,userId,status:'OTP_SENT',otpHash:{startsWith:prepared.code.prefix},otpExpiresAt:prepared.expires }, data: { status:'EXPIRED',otpHash:null } });
        throw ApiError.internal('Could not deliver the signing code. Please wait before requesting another.');
      }
    }
    return { message: development ? 'Development signing code generated' : 'Signing code sent via configured email service', expiresIn: Math.max(0,Math.floor((prepared.expires.getTime()-Date.now())/1000)), ...(development ? {_devOtp:prepared.code.otp} : {}) };
  }

  async verifyAndSign({ loanId,userId,otp,consent,ipAddress,userAgent }) {
    if (consent !== true) throw ApiError.badRequest('Explicit agreement consent is required');
    if (typeof otp !== 'string' || !/^\d{6}$/.test(otp)) throw ApiError.badRequest('Signing code must contain exactly six digits');
    const result = await prisma.$transaction(async tx => {
      const loan = await pendingLoan(tx,loanId,userId);
      const signature = await tx.digitalSignature.findUnique({where:signatureKey(loanId,userId)});
      if (!signature) throw ApiError.notFound('Please request a signing code first');
      if (signature.status === 'SIGNED') throw ApiError.conflict('You have already confirmed this agreement');
      const record = codes.inspect(signature.otpHash);
      if (signature.status !== 'OTP_SENT' || !signature.otpExpiresAt || signature.otpExpiresAt.getTime() <= Date.now() || !record || record.attempts >= codes.MAX_ATTEMPTS) {
        if (signature.status === 'OTP_SENT') await tx.digitalSignature.update({where:{id:signature.id},data:{status:'EXPIRED',otpHash:null}});
        return {error:ApiError.badRequest('Signing code expired or unavailable. Please request a new code.')};
      }
      if (!codes.matches(key(),loanId,userId,otp,record)) {
        const attempts = record.attempts+1;
        const locked = attempts >= codes.MAX_ATTEMPTS;
        await tx.digitalSignature.update({where:{id:signature.id},data:{otpHash:locked?null:record.prefix+attempts,status:locked?'EXPIRED':'OTP_SENT'}});
        // Return, rather than throw, inside transaction so the failed attempt is committed.
        return {error:locked?rateError('Signing code locked after five incorrect attempts. Request a new code when available.'):ApiError.unauthorized('Invalid signing code')};
      }
      const signedAt = new Date();
      const signatureHash = sha256(JSON.stringify([loanId,userId,signedAt.toISOString(),loan.integrityHash,record.nonce]));
      await tx.digitalSignature.update({where:{id:signature.id},data:{status:'SIGNED',signedAt,ipAddress,userAgent,signatureHash,otpHash:null,otpExpiresAt:null}});
      const signatures = await tx.digitalSignature.findMany({where:{loanId,status:'SIGNED'},select:{userId:true}});
      const signed = new Set(signatures.map(s=>s.userId));
      const allSigned = loan.participants.length>=2 && loan.participants.every(p=>signed.has(p.userId));
      await tx.auditLog.create({data:{entityType:'LOAN',entityId:loanId,action:'SIGN',actorId:userId,newValues:{signedAt:signedAt.toISOString(),signatureHash,consent:true,agreementIntegrityHash:loan.integrityHash},ipAddress,userAgent}});
      if (allSigned) {
        await tx.loanAgreement.update({where:{id:loanId},data:{status:'ACTIVE',activatedAt:signedAt}});
        await tx.repaymentSchedule.updateMany({where:{loanId,installmentNumber:1,status:'UPCOMING'},data:{status:'DUE'}});
        await tx.notification.createMany({data:loan.participants.map(p=>({userId:p.userId,type:'LOAN_SIGNED',title:'Agreement Activated',message:'Both participants have confirmed agreement '+loan.agreementNumber+'.',data:{loanId}}))});
        await tx.auditLog.create({data:{entityType:'LOAN',entityId:loanId,action:'STATUS_CHANGE',actorId:userId,oldValues:{status:'PENDING_SIGNATURES'},newValues:{status:'ACTIVE'},metadata:{trigger:'all_participants_confirmed'}}});
      }
      return {signedAt,signatureHash,loanActivated:allSigned,participants:loan.participants.map(p=>p.userId)};
    });
    if (result.error) throw result.error;
    if (result.loanActivated) await Promise.all(result.participants.map(id=>cacheService.del('dashboard:'+id)));
    return {signedAt:result.signedAt,signatureHash:result.signatureHash,loanActivated:result.loanActivated};
  }
}
module.exports = new SignatureService();
