const express = require('express');
const controller = require('./kyc.controller');
const auth = require('../../middleware/auth');
const authorize = require('../../middleware/authorize');
const validate = require('../../middleware/validate');
const ApiError = require('../../utils/ApiError');
const { verifyKyc } = require('./kyc.validation');
const router = express.Router();

/**
 * @swagger
 * /kyc/demo/submit:
 *   post:
 *     summary: Submit a fictional demo eligibility request (no identity files)
 *     tags: [KYC]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [confirmDemo]
 *             properties:
 *               confirmDemo:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       201:
 *         description: Demo submission pending
 */
router.post('/demo/submit', auth, authorize('USER'), controller.submit);
// Reject before multipart middleware can write any files.
router.post('/submit', auth, (_req, _res, next) => next(ApiError.forbidden('Identity document uploads are disabled in this demo')));
/**
 * @swagger
 * /kyc/status:
 *   get:
 *     summary: Get demo eligibility status
 *     tags: [KYC]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Eligibility status
 */
router.get('/status', auth, controller.getStatus);
/**
 * @swagger
 * /kyc/pending:
 *   get:
 *     summary: "Admin: List pending fictional submissions"
 *     tags: [KYC]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Paginated demo review queue
 */
router.get('/pending', auth, authorize('ADMIN'), controller.listPending);
/**
 * @swagger
 * /kyc/{id}/verify:
 *   patch:
 *     summary: "Admin: Approve or reject a fictional submission"
 *     tags: [KYC]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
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
 *             required: [status, reviewVersion]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [VERIFIED, REJECTED]
 *               reviewVersion:
 *                 type: string
 *                 format: date-time
 *               rejectionReason:
 *                 type: string
 *                 enum: ["Demo submission needs another review", "Demo workflow test: please resubmit"]
 *     responses:
 *       200:
 *         description: Demo review recorded
 */
router.patch('/:id/verify', auth, authorize('ADMIN'), validate(verifyKyc), controller.verify);
module.exports = router;
