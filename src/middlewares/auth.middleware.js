const jwt = require('jsonwebtoken');
const env = require('../config/env');
const response = require('../utils/response');
const { errorCodes } = require('../utils/response');

/**
 * JWT Authentication Middleware
 * Verifies the JWT token from Authorization header
 * Returns specific error codes for mobile token handling
 */
const authenticate = (req, res, next) => {
    try {
        // Get token from header
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return response.unauthorized(
                res,
                'Access token is required',
                errorCodes.AUTH_TOKEN_REQUIRED
            );
        }

        const token = authHeader.split(' ')[1];

        // Verify token
        const decoded = jwt.verify(token, env.jwt.secret);

        // Attach user info to request
        req.user = decoded;

        next();
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            return response.unauthorized(
                res,
                'Access token has expired',
                errorCodes.AUTH_TOKEN_EXPIRED
            );
        }
        if (error.name === 'JsonWebTokenError') {
            return response.unauthorized(
                res,
                'Invalid access token',
                errorCodes.AUTH_TOKEN_INVALID
            );
        }
        return response.unauthorized(
            res,
            'Authentication failed',
            errorCodes.AUTH_TOKEN_INVALID
        );
    }
};

/**
 * Optional Authentication Middleware
 * Attaches user info if token exists, but doesn't require it
 */
const optionalAuth = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.split(' ')[1];
            const decoded = jwt.verify(token, env.jwt.secret);
            req.user = decoded;
        }

        next();
    } catch (error) {
        // Continue without user info if token is invalid
        next();
    }
};

/**
 * Role-based Authorization Middleware
 * @param {string[]} roles - Array of allowed roles
 */
const authorize = (...roles) => {
    return (req, res, next) => {
        if (!req.user) {
            return response.unauthorized(
                res,
                'Authentication required',
                errorCodes.AUTH_TOKEN_REQUIRED
            );
        }

        if (!roles.includes(req.user.role)) {
            return response.forbidden(
                res,
                'Insufficient permissions',
                errorCodes.AUTH_FORBIDDEN
            );
        }

        next();
    };
};

module.exports = {
    authenticate,
    optionalAuth,
    authorize,
};
