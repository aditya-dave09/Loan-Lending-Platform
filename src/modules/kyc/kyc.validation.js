const Joi = require('joi');
const reasons = ['Demo submission needs another review', 'Demo workflow test: please resubmit'];
const verifyKyc = {
  params: Joi.object({ id: Joi.string().uuid().required() }),
  body: Joi.object({
    status: Joi.string().valid('VERIFIED', 'REJECTED').required(),
    reviewVersion: Joi.string().isoDate().required(),
    rejectionReason: Joi.string().valid(...reasons).when('status', {
      is: 'REJECTED', then: Joi.required(), otherwise: Joi.forbidden(),
    }),
  }),
};
module.exports = { verifyKyc };
