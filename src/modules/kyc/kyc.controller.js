const service = require('./kyc.service');
const ApiResponse = require('../../utils/ApiResponse');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { parsePagination } = require('../../utils/helpers');

const submit = asyncHandler(async (req, res) => {
  if (!req.is('application/json') || !req.body || req.body.confirmDemo !== true || Object.keys(req.body).length !== 1) {
    throw ApiError.badRequest('Only a demo confirmation is accepted. Do not send identity data or files.');
  }
  const result = await service.submitDemo(req.user.id);
  res.status(201).json(ApiResponse.created(result, 'Demo verification submitted'));
});
const getStatus = asyncHandler(async (req, res) => res.json(ApiResponse.ok(await service.getStatus(req.user.id))));
const listPending = asyncHandler(async (req, res) => {
  const { page, limit } = parsePagination(req.query);
  res.json(ApiResponse.ok(await service.listPending({ page, limit: Math.min(limit, 50) })));
});
const verify = asyncHandler(async (req, res) => {
  const result = await service.verify({ kycId: req.params.id, ...req.body, adminId: req.user.id });
  res.json(ApiResponse.ok(result, 'Demo review recorded'));
});
module.exports = { submit, getStatus, listPending, verify };
