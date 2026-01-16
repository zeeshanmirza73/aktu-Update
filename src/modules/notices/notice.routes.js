const express = require('express');
const router = express.Router();
const noticeController = require('./notice.controller');
const { authenticate, authorize, optionalAuth } = require('../../middlewares/auth.middleware');

// Public routes (with optional auth)
router.get('/', optionalAuth, noticeController.getAllNotices);
router.get('/:id', optionalAuth, noticeController.getNoticeById);

// Protected routes (admin only)
router.post('/', authenticate, authorize('admin'), noticeController.createNotice);
router.put('/:id', authenticate, authorize('admin'), noticeController.updateNotice);
router.delete('/:id', authenticate, authorize('admin'), noticeController.deleteNotice);

module.exports = router;
