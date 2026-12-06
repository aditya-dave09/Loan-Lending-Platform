const { Prisma } = require('@prisma/client');
const prisma = require('../../config/database');
const ApiError = require('../../utils/ApiError');
const cacheService = require('../../services/cache.service');
const decimal = (value) => new Prisma.Decimal(value || 0);
const payable = ['DUE', 'PARTIALLY_PAID', 'OVERDUE'];
const remaining = (row) => decimal(row.amountDue).minus(row.paidAmount);

async function lockLoan(tx, id) {
  const rows = await tx.$queryRaw`SELECT id FROM "loan_agreements" WHERE id = ${id} FOR UPDATE`;
  if (!rows.length) throw ApiError.notFound('Loan agreement not found');
  const loan = await tx.loanAgreement.findUnique({ where: { id }, include: { participants: true } });
  if (!loan) throw ApiError.notFound('Loan agreement not found');
  return loan;
}
function requireRole(loan, userId, role) {
  if (!loan.participants.some(p => p.userId === userId && p.role === role)) {
    throw ApiError.forbidden(`Only the ${role.toLowerCase()} can perform this action`);
  }
}
async function notify(tx, userId, title, message, loanId, transactionId) {
  await tx.notification.create({ data: { userId, type: 'SYSTEM', title, message, data: { loanId, transactionId } } });
}
const paymentFields = { id: true, amountPaid: true, paymentMethod: true, transactionRef: true, paidAt: true, reviewStatus: true, reviewedAt: true, rejectionReason: true };

class RepaymentService {
  async getSchedule(loanId, userId) {
    const loan = await prisma.loanAgreement.findUnique({ where: { id: loanId }, include: {
      participants: true,
      repaymentSchedule: { orderBy: { installmentNumber: 'asc' }, include: { transactions: { orderBy: { paidAt: 'desc' }, select: paymentFields } } },
    } });
    if (!loan) throw ApiError.notFound('Loan agreement not found');
    if (!loan.participants.some(p => p.userId === userId)) throw ApiError.forbidden('You are not a participant in this loan');
    const total = decimal(loan.totalRepayable);
    const paid = loan.repaymentSchedule.reduce((sum, row) => sum.plus(row.paidAmount), decimal(0));
    const pending = loan.repaymentSchedule.reduce((sum, row) => row.transactions.filter(p => p.reviewStatus === 'PENDING').reduce((s,p) => s.plus(p.amountPaid), sum), decimal(0));
    const next = loan.repaymentSchedule.find(row => row.status !== 'PAID');
    return { summary: { totalRepayable: total.toFixed(2), totalPaid: paid.toFixed(2), totalRemaining: Prisma.Decimal.max(0, total.minus(paid)).toFixed(2), pendingAmount: pending.toFixed(2), nextDueDate: next?.dueDate || null, nextDueAmount: next ? Prisma.Decimal.max(0, remaining(next)).toFixed(2) : null, overdueCount: loan.repaymentSchedule.filter(row => row.status === 'OVERDUE').length }, schedule: loan.repaymentSchedule.map(row => ({ id: row.id, installment: row.installmentNumber, amountDue: row.amountDue, principalPortion: row.principalPortion, interestPortion: row.interestPortion, dueDate: row.dueDate, status: row.status, paidAmount: row.paidAmount, paidAt: row.paidAt, transactions: row.transactions })) };
  }
  async recordPayment({ scheduleId, amountPaid, paymentMethod, transactionRef, notes, userId }) {
    const amount = decimal(amountPaid);
    if (!amount.isFinite() || amount.lte(0) || amount.decimalPlaces() > 2) throw ApiError.badRequest('Enter a positive amount with at most two decimal places');
    return prisma.$transaction(async tx => {
      const initial = await tx.repaymentSchedule.findUnique({ where: { id: scheduleId }, select: { loanId: true } });
      if (!initial) throw ApiError.notFound('Repayment schedule not found');
      const loan = await lockLoan(tx, initial.loanId);
      requireRole(loan, userId, 'BORROWER');
      if (loan.status !== 'ACTIVE') throw ApiError.badRequest('Only active loans accept repayment reports');
      const row = await tx.repaymentSchedule.findUnique({ where: { id: scheduleId } });
      const first = await tx.repaymentSchedule.findFirst({ where: { loanId: loan.id, status: { not: 'PAID' } }, orderBy: { installmentNumber: 'asc' } });
      if (!row || first?.id !== scheduleId || !payable.includes(row.status)) throw ApiError.conflict('Only the next payable installment can be reported');
      if (amount.gt(remaining(row))) throw ApiError.badRequest('Amount exceeds remaining installment balance');
      const pending = await tx.repaymentTransaction.findFirst({ where: { scheduleId, reviewStatus: 'PENDING' }, select: { id: true } });
      if (pending) throw ApiError.conflict('A repayment report is already awaiting lender review');
      const report = await tx.repaymentTransaction.create({ data: { scheduleId, amountPaid: amount, paymentMethod, transactionRef, notes, recordedBy: userId, reviewStatus: 'PENDING' } });
      const lender = loan.participants.find(p => p.role === 'LENDER');
      await notify(tx, lender.userId, 'Repayment report awaiting review', 'Review the borrower-reported repayment in the agreement.', loan.id, report.id);
      return { transactionId: report.id, installment: row.installmentNumber, amountPaid: amount.toFixed(2), status: 'PENDING', remainingBalance: remaining(row).toFixed(2) };
    });
  }
  async reviewPayment({ transactionId, decision, userId }) {
    const result = await prisma.$transaction(async tx => {
      const initial = await tx.repaymentTransaction.findUnique({ where: { id: transactionId }, select: { schedule: { select: { loanId: true } } } });
      if (!initial) throw ApiError.notFound('Repayment report not found');
      const loan = await lockLoan(tx, initial.schedule.loanId);
      requireRole(loan, userId, 'LENDER');
      if (loan.status !== 'ACTIVE') throw ApiError.conflict('Agreement is not active');
      const report = await tx.repaymentTransaction.findUnique({ where: { id: transactionId }, include: { schedule: true } });
      if (!report || report.reviewStatus !== 'PENDING') throw ApiError.conflict('This report has already been reviewed');
      const row = report.schedule;
      if (!['APPROVED', 'REJECTED'].includes(decision)) throw ApiError.badRequest('Invalid review decision');
      const approved = decision === 'APPROVED';
      if (approved && (!payable.includes(row.status) || decimal(report.amountPaid).lte(0) || decimal(report.amountPaid).gt(remaining(row)))) throw ApiError.conflict('Repayment no longer fits the outstanding balance');
      const now = new Date();
      await tx.repaymentTransaction.update({ where: { id: transactionId }, data: { reviewStatus: decision, reviewedAt: now, reviewedBy: userId, rejectionReason: approved ? null : 'Lender did not acknowledge this report' } });
      let balance = remaining(row);
      if (approved) {
        const paid = decimal(row.paidAmount).plus(report.amountPaid);
        balance = decimal(row.amountDue).minus(paid);
        const full = balance.eq(0);
        await tx.repaymentSchedule.update({ where: { id: row.id }, data: { paidAmount: paid, status: full ? 'PAID' : (row.status === 'OVERDUE' ? 'OVERDUE' : 'PARTIALLY_PAID'), paidAt: full ? now : null } });
        if (full) {
          const next = await tx.repaymentSchedule.findFirst({ where: { loanId: loan.id, status: { not: 'PAID' } }, orderBy: { installmentNumber: 'asc' } });
          if (!next) {
            await tx.loanAgreement.update({ where: { id: loan.id }, data: { status: 'COMPLETED', completedAt: now } });
            for (const p of loan.participants) await notify(tx, p.userId, 'Agreement completed', 'All scheduled installments are recorded as paid.', loan.id, report.id);
          } else if (next.status === 'UPCOMING') {
            await tx.repaymentSchedule.update({ where: { id: next.id }, data: { status: 'DUE' } });
          }
        }
      }
      const borrower = loan.participants.find(p => p.role === 'BORROWER');
      await notify(tx, borrower.userId, approved ? 'Repayment acknowledged' : 'Repayment report rejected', approved ? 'The lender acknowledged your report and the balance has been updated.' : 'The lender rejected your report. The balance is unchanged.', loan.id, report.id);
      return { transactionId, status: decision, remainingBalance: balance.toFixed(2), users: loan.participants.map(p => p.userId) };
    });
    await Promise.all(result.users.map(id => cacheService.del(`dashboard:${id}`)));
    const { users, ...response } = result;
    return response;
  }
}
module.exports = new RepaymentService();
