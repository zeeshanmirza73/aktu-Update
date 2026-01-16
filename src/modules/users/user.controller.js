const userService = require('./user.service');
const response = require('../../utils/response');
const { asyncHandler } = require('../../middlewares/error.middleware');

/**
 * Get all users
 * GET /api/users
 */
const getAllUsers = asyncHandler(async (req, res) => {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;

    const result = await userService.getAllUsers(page, limit);

    return response.paginated(res, result.users, result.pagination);
});

/**
 * Get user by ID
 * GET /api/users/:id
 */
const getUserById = asyncHandler(async (req, res) => {
    const user = await userService.getUserById(req.params.id);

    return response.success(res, user);
});

/**
 * Update user
 * PUT /api/users/:id
 */
const updateUser = asyncHandler(async (req, res) => {
    const user = await userService.updateUser(req.params.id, req.body);

    return response.success(res, user, 'User updated successfully');
});

/**
 * Delete user
 * DELETE /api/users/:id
 */
const deleteUser = asyncHandler(async (req, res) => {
    await userService.deleteUser(req.params.id);

    return response.success(res, null, 'User deleted successfully');
});

/**
 * Change password
 * PUT /api/users/change-password
 */
const changePassword = asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
        return response.badRequest(res, 'Current password and new password are required');
    }

    if (newPassword.length < 6) {
        return response.badRequest(res, 'New password must be at least 6 characters');
    }

    const result = await userService.changePassword(req.user.id, currentPassword, newPassword);

    return response.success(res, result);
});

module.exports = {
    getAllUsers,
    getUserById,
    updateUser,
    deleteUser,
    changePassword,
};
