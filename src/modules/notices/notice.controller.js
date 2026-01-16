const noticeService = require('./notice.service');
const response = require('../../utils/response');
const { asyncHandler } = require('../../middlewares/error.middleware');

/**
 * Get all notices
 * GET /api/notices
 */
const getAllNotices = asyncHandler(async (req, res) => {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;

    // Default to active only, unless admin requests specific state
    let isActive = true;

    if (req.user && req.user.role === 'admin') {
        if (req.query.active !== undefined) {
            isActive = req.query.active === 'true';
        } else {
            isActive = null; // Show all for admin if not specified
        }
    }

    const result = await noticeService.getAllNotices(page, limit, isActive);

    return response.paginated(res, result.notices, result.pagination);
});

/**
 * Get notice by ID
 * GET /api/notices/:id
 */
const getNoticeById = asyncHandler(async (req, res) => {
    const notice = await noticeService.getNoticeById(req.params.id);

    return response.success(res, notice);
});

/**
 * Create notice
 * POST /api/notices
 */
const createNotice = asyncHandler(async (req, res) => {
    const { title, content } = req.body;

    if (!title || !content) {
        return response.badRequest(res, 'Title and content are required');
    }

    const notice = await noticeService.createNotice(req.body);

    return response.created(res, notice, 'Notice created successfully');
});

/**
 * Update notice
 * PUT /api/notices/:id
 */
const updateNotice = asyncHandler(async (req, res) => {
    const notice = await noticeService.updateNotice(req.params.id, req.body);

    return response.success(res, notice, 'Notice updated successfully');
});

/**
 * Delete notice
 * DELETE /api/notices/:id
 */
const deleteNotice = asyncHandler(async (req, res) => {
    await noticeService.deleteNotice(req.params.id);

    return response.success(res, null, 'Notice deleted successfully');
});

module.exports = {
    getAllNotices,
    getNoticeById,
    createNotice,
    updateNotice,
    deleteNotice,
};
