const express = require('express');
const controller = require('./repayment.controller');
const auth = require('../../middleware/auth');
const validate = require('../../middleware/validate');
const rules = require('./repayment.validation');
const ApiError = require('../../utils/ApiError');
const router = express.Router();
function jsonOnly(req, _res, next) {
  if (!req.is('application/json')) return next(ApiError.badRequest('Only JSON is accepted; payment proof uploads are disabled in this demo'));
  next();
}
/**
 * @swagger
 * /loans/{id}/repayments:
 *   get:
 *     summary: View installment balances and repayment review history
 *     tags: [Repayments]
 *     security:
 *       - bearerAuth: []
 */
router.get('/loans/:id/repayments', auth, validate(rules.getSchedule), controller.getSchedule);
/**
 * @swagger
 * /repayments/{scheduleId}/pay:
 *   post:
 *     summary: Borrower reports repayment (pending lender acknowledgment)
 *     tags: [Repayments]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [amountPaid, paymentMethod]
 *             properties:
 *               amountPaid:
 *                 type: number
 *               paymentMethod:
 *                 type: string
 *                 enum: [UPI, BANK_TRANSFER, CASH, CHEQUE, OTHER]
 */
router.post('/repayments/:scheduleId/pay', auth, jsonOnly, validate(rules.recordPayment), controller.recordPayment);
/**
 * @swagger
 * /repayments/{transactionId}/review:
 *   patch:
 *     summary: Lender acknowledges or rejects a repayment report
 *     tags: [Repayments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: transactionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [decision]
 *             properties:
 *               decision:
 *                 type: string
 *                 enum: [APPROVED, REJECTED]
 */
router.patch('/repayments/:transactionId/review', auth, jsonOnly, validate(rules.reviewPayment), controller.reviewPayment);
module.exports = router;
