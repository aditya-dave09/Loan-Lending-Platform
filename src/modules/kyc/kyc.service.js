const { randomUUID } = require('node:crypto');
const prisma = require('../../config/database');
const ApiError = require('../../utils/ApiError');

const PREFIX = 'DEMO-';
const demoEnabled = () => process.env.DEMO_KYC_ENABLED === 'true' ||
  (process.env.NODE_ENV === 'development' && process.env.DEMO_KYC_ENABLED !== 'false');
const demoRecord = { documentNumber: { startsWith: PREFIX }, documentFileId: null, selfieFileId: null };
const isDemo = (record) => !!record && record.documentNumber.startsWith(PREFIX) &&
  !record.documentFileId && !record.selfieFileId;

function requireDemo() {
  if (!demoEnabled()) throw ApiError.forbidden('Demo verification is disabled on this server');
}
async function lockUser(tx, id) {
  await tx.$queryRaw`SELECT id FROM "users" WHERE id = ${id} FOR UPDATE`;
  const user = await tx.user.findUnique({ where: { id }, select: { id: true, role: true, isActive: true, kycStatus: true } });
  if (!user || !user.isActive) throw ApiError.forbidden('Account unavailable');
  return user;
}

async function getStatus(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: {
    role: true, kycStatus: true, kycVerification: { select: { documentNumber: true, documentFileId: true, selfieFileId: true, rejectionReason: true, updatedAt: true } },
  } });
  if (!user) throw ApiError.notFound('Account not found');
  const record = user.kycVerification;
  const demoSubmission = isDemo(record);
  return { status: user.kycStatus, demoEnabled: demoEnabled(), demoSubmission,
    canSubmit: demoEnabled() && user.role === 'USER' && ['NOT_SUBMITTED', 'REJECTED'].includes(user.kycStatus) && (!record || demoSubmission),
    ...(demoSubmission ? { rejectionReason: record.rejectionReason, submittedAt: record.updatedAt } : {}),
  };
}

async function submitDemo(userId) {
  requireDemo();
  return prisma.$transaction(async (tx) => {
    const user = await lockUser(tx, userId);
    if (user.role !== 'USER') throw ApiError.forbidden('Only demo user accounts may submit');
    if (!['NOT_SUBMITTED', 'REJECTED'].includes(user.kycStatus)) throw ApiError.conflict('Account already pending or approved');
    const old = await tx.kycVerification.findUnique({ where: { userId } });
    if (old && !isDemo(old)) throw ApiError.conflict('Existing non-demo verification requires a separate review');
    // Existing schema requires a document type/number. These are synthetic server-generated placeholders, not identity data.
    const data = { documentType: 'PASSPORT', documentNumber: PREFIX + randomUUID(), documentFileId: null, selfieFileId: null,
      rejectionReason: null, verifiedAt: null, verifiedBy: null };
    const record = await tx.kycVerification.upsert({ where: { userId }, update: data, create: { userId, ...data } });
    await tx.user.update({ where: { id: userId }, data: { kycStatus: 'PENDING' } });
    return { id: record.id, status: 'PENDING' };
  });
}

async function listPending({ page, limit }) {
  requireDemo();
  const where = { ...demoRecord, user: { kycStatus: 'PENDING', role: 'USER', isActive: true } };
  const [records, total] = await Promise.all([
    prisma.kycVerification.findMany({ where, select: { id: true, updatedAt: true, user: { select: { firstName: true, lastName: true, email: true } } },
      orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }], skip: (page - 1) * limit, take: limit }),
    prisma.kycVerification.count({ where }),
  ]);
  return { submissions: records.map(r => ({ id: r.id, reviewVersion: r.updatedAt.toISOString(), submittedAt: r.updatedAt, user: r.user })), total, page, limit };
}

async function verify({ kycId, status, rejectionReason, reviewVersion, adminId }) {
  requireDemo();
  return prisma.$transaction(async (tx) => {
    const initial = await tx.kycVerification.findUnique({ where: { id: kycId }, select: { userId: true } });
    if (!initial) throw ApiError.notFound('Submission not found');
    if (initial.userId === adminId) throw ApiError.forbidden('Self-review is not allowed');
    const user = await lockUser(tx, initial.userId);
    const record = await tx.kycVerification.findUnique({ where: { id: kycId } });
    if (!isDemo(record) || user.role !== 'USER') throw ApiError.notFound('Demo submission not found');
    if (user.kycStatus !== 'PENDING' || record.updatedAt.toISOString() !== reviewVersion) throw ApiError.conflict('Submission changed; refresh the review queue');
    const approved = status === 'VERIFIED';
    await tx.kycVerification.update({ where: { id: kycId }, data: { verifiedAt: approved ? new Date() : null, verifiedBy: adminId,
      rejectionReason: approved ? null : rejectionReason } });
    await tx.user.update({ where: { id: user.id }, data: { kycStatus: status } });
    await tx.notification.create({ data: { userId: user.id, type: approved ? 'KYC_APPROVED' : 'KYC_REJECTED',
      title: approved ? 'Demo eligibility approved' : 'Demo eligibility rejected',
      message: approved ? 'You may now create fictional loan agreements. No real identity verification was performed.' : 'Demo review rejected: ' + rejectionReason } });
    return { status };
  });
}

module.exports = { getStatus, submitDemo, listPending, verify };
