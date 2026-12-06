const repaymentService = require('./repayment.service');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const getSchedule = asyncHandler(async (req, res) => {
  res.json(ApiResponse.ok(await repaymentService.getSchedule(req.params.id, req.user.id)));
});
const recordPayment = asyncHandler(async (req, res) => {
  const result = await repaymentService.recordPayment({ ...req.body, scheduleId: req.params.scheduleId, userId: req.user.id });
  res.status(201).json(ApiResponse.created(result, 'Repayment reported; awaiting lender review'));
});
const reviewPayment = asyncHandler(async (req, res) => {
  const result = await repaymentService.reviewPayment({ transactionId: req.params.transactionId, decision: req.body.decision, userId: req.user.id });
  res.json(ApiResponse.ok(result));
});
module.exports = { getSchedule, recordPayment, reviewPayment };
