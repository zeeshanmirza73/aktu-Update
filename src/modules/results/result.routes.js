const express = require('express');
const router = express.Router();
const resultController = require('./result.controller');
const { authenticate, authorize } = require('../../middlewares/auth.middleware');

// All routes require authentication
router.use(authenticate);

// User routes
router.get('/my', resultController.getMyResults);
router.get('/:id', resultController.getResultById);

// Admin routes
router.get('/', authorize('admin'), resultController.getAllResults);
router.post('/', authorize('admin'), resultController.createResult);
router.put('/:id', authorize('admin'), resultController.updateResult);
router.delete('/:id', authorize('admin'), resultController.deleteResult);
router.put('/:id/publish', authorize('admin'), resultController.publishResult);

module.exports = router;
