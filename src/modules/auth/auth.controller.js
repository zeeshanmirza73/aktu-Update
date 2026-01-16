const authService = require('./auth.service');
const response = require('../../utils/response');
const { asyncHandler } = require('../../middlewares/error.middleware');
const { errorCodes } = require('../../utils/response');

/**
 * Register new user
 * POST /api/auth/register
 */
const register = asyncHandler(async (req, res) => {
    const { name, email, password } = req.body;

    // Validate required fields
    if (!name || !email || !password) {
        return response.badRequest(
            res,
            'Name, email and password are required',
            errorCodes.VALIDATION_REQUIRED_FIELD
        );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        return response.badRequest(res, 'Invalid email format', errorCodes.VALIDATION_INVALID_EMAIL);
    }

    // Validate password length
    if (password.length < 6) {
        return response.badRequest(
            res,
            'Password must be at least 6 characters',
            errorCodes.VALIDATION_WEAK_PASSWORD
        );
    }

    const result = await authService.register({ name, email, password });

    return response.created(res, result, 'User registered successfully');
});

/**
 * Login user
 * POST /api/auth/login
 */
const login = asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    // Validate required fields
    if (!email || !password) {
        return response.badRequest(
            res,
            'Email and password are required',
            errorCodes.VALIDATION_REQUIRED_FIELD
        );
    }

    const result = await authService.login(email, password);

    return response.success(res, result, 'Login successful');
});

/**
 * Refresh access token
 * POST /api/auth/refresh
 */
const refreshToken = asyncHandler(async (req, res) => {
    const { refreshToken } = req.body;

    if (!refreshToken) {
        return response.badRequest(
            res,
            'Refresh token is required',
            errorCodes.AUTH_REFRESH_TOKEN_REQUIRED
        );
    }

    const result = await authService.refreshAccessToken(refreshToken);

    return response.success(res, result, 'Token refreshed successfully');
});

/**
 * Logout (revoke refresh token)
 * POST /api/auth/logout
 */
const logout = asyncHandler(async (req, res) => {
    const { refreshToken } = req.body;

    if (!refreshToken) {
        return response.badRequest(
            res,
            'Refresh token is required',
            errorCodes.AUTH_REFRESH_TOKEN_REQUIRED
        );
    }

    const result = await authService.revokeRefreshToken(refreshToken);

    return response.success(res, result, 'Logged out successfully');
});

/**
 * Logout from all devices
 * POST /api/auth/logout-all
 */
const logoutAll = asyncHandler(async (req, res) => {
    const result = await authService.revokeAllUserTokens(req.user.id);

    return response.success(res, result, 'Logged out from all devices');
});

/**
 * Get current user profile
 * GET /api/auth/me
 */
const getProfile = asyncHandler(async (req, res) => {
    const user = await authService.getProfile(req.user.id);

    return response.success(res, user);
});

module.exports = {
    register,
    login,
    refreshToken,
    logout,
    logoutAll,
    getProfile,
};
