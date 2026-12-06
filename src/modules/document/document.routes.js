const express = require('express');
const documentController = require('./document.controller');
const auth = require('../../middleware/auth');
const ApiError = require('../../utils/ApiError');
const router = express.Router();

// Generated agreement PDFs still use the separate authenticated loan PDF route.
// Do not accept arbitrary uploads until storage and authorization are hardened.
router.post('/upload', auth, (_req, _res, next) => next(ApiError.forbidden('File uploads are disabled in this demo')));
/**
 * @swagger
 * /documents/{id}:
 *   get:
 *     summary: Download an authorized existing document
 *     tags: [Documents]
 *     security:
 *       - bearerAuth: []
 */
router.get('/:id', auth, documentController.download);
module.exports = router;
