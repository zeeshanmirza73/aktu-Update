const resultService = require('./result.service');
const response = require('../../utils/response');
const { asyncHandler } = require('../../middlewares/error.middleware');

/**
 * Get all results
 * GET /api/results
 */
const getAllResults = asyncHandler(async (req, res) => {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const filters = {
        examName: req.query.exam,
        examCode: req.query.code,
        semester: req.query.semester,
        status: req.query.status,
    };

    const result = await resultService.getAllResults(page, limit, filters);

    return response.paginated(res, result.results, result.pagination);
});

/**
 * Get result by ID
 * GET /api/results/:id
 */
const getResultById = asyncHandler(async (req, res) => {
    const result = await resultService.getResultById(req.params.id);

    return response.success(res, result);
});

/**
 * Get my results (for authenticated user)
 * GET /api/results/my
 */
const getMyResults = asyncHandler(async (req, res) => {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const filters = {
        userId: req.user.id,
        examName: req.query.exam,
        examCode: req.query.code,
        semester: req.query.semester,
        status: 'published', // Types of results user can see? Maybe 'published' only by default? 
        // Let's assume users can see all their results for now, or maybe only published?
        // Requirement said "Ensure public vs admin access is clear". 
        // Usually users only see published results.
    };

    // Override status if passed ? No, user shouldn't see 'draft'
    // Let's enforce published for safety, or allow if user is checking their own status?
    // Let's stick to safe defaults: usually students only see published results.

    // However, existing code didn't enforce it. I'll enforce 'published' for users.
    if (req.query.status) {
        // Ignore user provided status override for safety or allow? 
        // Let's just pass userId and other filters. The service handles userId filtering.
    }

    const result = await resultService.getAllResults(page, limit, filters);

    return response.paginated(res, result.results, result.pagination);
});

/**
 * Create result
 * POST /api/results
 */
const createResult = asyncHandler(async (req, res) => {
    const { user_id, exam_name, score, total_marks } = req.body;

    if (!user_id || !exam_name || score === undefined || !total_marks) {
        return response.badRequest(res, 'User ID, exam name, score, and total marks are required', response.errorCodes.VALIDATION_REQUIRED_FIELD);
    }

    if (score < 0 || total_marks <= 0) {
        return response.badRequest(res, 'Invalid score or total marks', response.errorCodes.RESULT_INVALID_SCORE);
    }

    if (score > total_marks) {
        return response.badRequest(res, 'Score cannot exceed total marks', response.errorCodes.RESULT_INVALID_SCORE);
    }

    const result = await resultService.createResult(req.body);

    return response.created(res, result, 'Result created successfully');
});

/**
 * Update result
 * PUT /api/results/:id
 */
const updateResult = asyncHandler(async (req, res) => {
    const result = await resultService.updateResult(req.params.id, req.body);

    return response.success(res, result, 'Result updated successfully');
});

/**
 * Delete result
 * DELETE /api/results/:id
 */
const deleteResult = asyncHandler(async (req, res) => {
    await resultService.deleteResult(req.params.id);

    return response.success(res, null, 'Result deleted successfully');
});

/**
 * Publish result
 * PUT /api/results/:id/publish
 */
const publishResult = asyncHandler(async (req, res) => {
    const result = await resultService.publishResult(req.params.id);

    return response.success(res, result, 'Result published successfully');
});

module.exports = {
    getAllResults,
    getResultById,
    getMyResults,
    createResult,
    updateResult,
    deleteResult,
    publishResult,
};
