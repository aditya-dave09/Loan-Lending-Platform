const Joi = require('joi');
const getSchedule = { params: Joi.object({ id: Joi.string().uuid().required() }) };
const recordPayment = {
  params: Joi.object({ scheduleId: Joi.string().uuid().required() }),
  body: Joi.object({
    amountPaid: Joi.number().positive().max(9999999999.99).precision(2).strict().required(),
    paymentMethod: Joi.string().valid('UPI', 'BANK_TRANSFER', 'CASH', 'CHEQUE', 'OTHER').required(),
    transactionRef: Joi.string().max(100).allow('', null).trim(),
    notes: Joi.string().max(500).allow('', null).trim(),
  }),
};
const reviewPayment = { params: Joi.object({ transactionId: Joi.string().uuid().required() }), body: Joi.object({ decision: Joi.string().valid('APPROVED', 'REJECTED').required() }) };
module.exports = { getSchedule, recordPayment, reviewPayment };
