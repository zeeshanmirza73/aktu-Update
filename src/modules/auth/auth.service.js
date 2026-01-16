const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const db = require('../../config/db');
const env = require('../../config/env');
const { errorCodes } = require('../../utils/response');

/**
 * Register a new user
 */
const register = async (userData) => {
    const { name, email, password, role = 'user' } = userData;

    // Check if user already exists
    const existingUser = await db.query(
        'SELECT id FROM users WHERE email = $1',
        [email]
    );

    if (existingUser.rows.length > 0) {
        const error = new Error('User with this email already exists');
        error.statusCode = 409;
        error.errorCode = errorCodes.USER_ALREADY_EXISTS;
        throw error;
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create user
    const result = await db.query(
        `INSERT INTO users (name, email, password, role, created_at)
     VALUES ($1, $2, $3, $4, NOW())
     RETURNING id, name, email, role, created_at`,
        [name, email, hashedPassword, role]
    );

    const user = result.rows[0];

    // Generate tokens
    const tokens = await generateTokenPair(user);

    return { user, ...tokens };
};

/**
 * Login user
 */
const login = async (email, password) => {
    // Find user by email
    const result = await db.query(
        'SELECT id, name, email, password, role FROM users WHERE email = $1',
        [email]
    );

    if (result.rows.length === 0) {
        const error = new Error('Invalid email or password');
        error.statusCode = 401;
        error.errorCode = errorCodes.AUTH_INVALID_CREDENTIALS;
        throw error;
    }

    const user = result.rows[0];

    // Verify password
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
        const error = new Error('Invalid email or password');
        error.statusCode = 401;
        error.errorCode = errorCodes.AUTH_INVALID_CREDENTIALS;
        throw error;
    }

    // Remove password from response
    delete user.password;

    // Generate tokens
    const tokens = await generateTokenPair(user);

    return { user, ...tokens };
};

/**
 * Get current user profile
 */
const getProfile = async (userId) => {
    const result = await db.query(
        'SELECT id, name, email, role, created_at FROM users WHERE id = $1',
        [userId]
    );

    if (result.rows.length === 0) {
        const error = new Error('User not found');
        error.statusCode = 404;
        error.errorCode = errorCodes.USER_NOT_FOUND;
        throw error;
    }

    return result.rows[0];
};

/**
 * Refresh access token using refresh token
 */
const refreshAccessToken = async (refreshToken) => {
    if (!refreshToken) {
        const error = new Error('Refresh token is required');
        error.statusCode = 400;
        error.errorCode = errorCodes.AUTH_REFRESH_TOKEN_REQUIRED;
        throw error;
    }

    // Verify refresh token
    let decoded;
    try {
        decoded = jwt.verify(refreshToken, env.refreshToken.secret);
    } catch (err) {
        const error = new Error(
            err.name === 'TokenExpiredError' ? 'Refresh token has expired' : 'Invalid refresh token'
        );
        error.statusCode = 401;
        error.errorCode = err.name === 'TokenExpiredError'
            ? errorCodes.AUTH_REFRESH_TOKEN_EXPIRED
            : errorCodes.AUTH_REFRESH_TOKEN_INVALID;
        throw error;
    }

    // Check if refresh token exists and is not revoked in DB
    const tokenResult = await db.query(
        `SELECT id, user_id, revoked_at FROM refresh_tokens 
     WHERE token = $1 AND user_id = $2`,
        [refreshToken, decoded.id]
    );

    if (tokenResult.rows.length === 0) {
        const error = new Error('Refresh token not found');
        error.statusCode = 401;
        error.errorCode = errorCodes.AUTH_REFRESH_TOKEN_INVALID;
        throw error;
    }

    if (tokenResult.rows[0].revoked_at) {
        const error = new Error('Refresh token has been revoked');
        error.statusCode = 401;
        error.errorCode = errorCodes.AUTH_REFRESH_TOKEN_REVOKED;
        throw error;
    }

    // Get user info
    const userResult = await db.query(
        'SELECT id, name, email, role FROM users WHERE id = $1',
        [decoded.id]
    );

    if (userResult.rows.length === 0) {
        const error = new Error('User not found');
        error.statusCode = 404;
        error.errorCode = errorCodes.USER_NOT_FOUND;
        throw error;
    }

    const user = userResult.rows[0];

    // Generate new access token only
    const accessToken = generateAccessToken(user);
    const accessTokenExpiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    return {
        accessToken,
        accessTokenExpiresAt,
        user,
    };
};

/**
 * Revoke refresh token (logout)
 */
const revokeRefreshToken = async (refreshToken) => {
    if (!refreshToken) {
        const error = new Error('Refresh token is required');
        error.statusCode = 400;
        error.errorCode = errorCodes.AUTH_REFRESH_TOKEN_REQUIRED;
        throw error;
    }

    const result = await db.query(
        `UPDATE refresh_tokens SET revoked_at = NOW() 
     WHERE token = $1 AND revoked_at IS NULL
     RETURNING id`,
        [refreshToken]
    );

    return {
        success: true,
        revoked: result.rows.length > 0
    };
};

/**
 * Revoke all refresh tokens for a user (logout everywhere)
 */
const revokeAllUserTokens = async (userId) => {
    const result = await db.query(
        `UPDATE refresh_tokens SET revoked_at = NOW() 
     WHERE user_id = $1 AND revoked_at IS NULL
     RETURNING id`,
        [userId]
    );

    return {
        success: true,
        revokedCount: result.rows.length
    };
};

/**
 * Generate access token (short-lived)
 */
const generateAccessToken = (user) => {
    return jwt.sign(
        { id: user.id, email: user.email, role: user.role, type: 'access' },
        env.jwt.secret,
        { expiresIn: env.jwt.expiresIn }
    );
};

/**
 * Generate refresh token (long-lived)
 */
const generateRefreshToken = (user) => {
    return jwt.sign(
        { id: user.id, type: 'refresh' },
        env.refreshToken.secret,
        { expiresIn: env.refreshToken.expiresIn }
    );
};

/**
 * Generate both access and refresh tokens
 */
const generateTokenPair = async (user) => {
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    // Calculate expiry times
    const accessTokenExpiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
    const refreshTokenExpiresAt = new Date(Date.now() + env.refreshToken.expiresInMs);

    // Save refresh token to database
    await db.query(
        `INSERT INTO refresh_tokens (user_id, token, expires_at, created_at)
     VALUES ($1, $2, $3, NOW())`,
        [user.id, refreshToken, refreshTokenExpiresAt]
    );

    return {
        accessToken,
        refreshToken,
        accessTokenExpiresAt,
        refreshTokenExpiresAt,
    };
};

module.exports = {
    register,
    login,
    getProfile,
    refreshAccessToken,
    revokeRefreshToken,
    revokeAllUserTokens,
};
