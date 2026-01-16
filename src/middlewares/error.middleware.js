const logger = require('../utils/logger');
const env = require('../config/env');
const errorCodes = require('../utils/errorCodes');

/**
 * Central Error Handler Middleware
 * Returns mobile-friendly error responses with error codes
 */
const errorHandler = (err, req, res, next) => {
    // Log the error
    logger.error(err.message, { stack: err.stack });

    // Default error values
    let statusCode = err.statusCode || 500;
    let message = err.message || 'Internal Server Error';
    let errorCode = err.errorCode || errorCodes.INTERNAL_ERROR;

    // Handle specific error types
    if (err.name === 'ValidationError') {
        statusCode = 422;
        message = 'Validation Error';
        errorCode = errorCodes.VALIDATION_INVALID_FORMAT;
    }

    if (err.name === 'CastError') {
        statusCode = 400;
        message = 'Invalid ID format';
        errorCode = errorCodes.BAD_REQUEST;
    }

    if (err.code === '23505') {
        // PostgreSQL unique violation
        statusCode = 409;
        message = 'Resource already exists';
        errorCode = errorCodes.USER_ALREADY_EXISTS;
    }

    if (err.code === '23503') {
        // PostgreSQL foreign key violation
        statusCode = 400;
        message = 'Referenced resource not found';
        errorCode = errorCodes.RESOURCE_NOT_FOUND;
    }

    // Send error response
    const errorResponse = {
        success: false,
        message,
        errorCode,
    };

    // Include stack trace in development
    if (env.nodeEnv === 'development') {
        errorResponse.stack = err.stack;
    }

    return res.status(statusCode).json(errorResponse);
};

/**
 * 404 Not Found Handler
 */
const notFoundHandler = (req, res, next) => {
    return res.status(404).json({
        success: false,
        message: `Route ${req.originalUrl} not found`,
        errorCode: errorCodes.RESOURCE_NOT_FOUND,
    });
};

/**
 * Async Handler Wrapper
 * Wraps async functions to catch errors
 */
const asyncHandler = (fn) => {
    return (req, res, next) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
};

module.exports = {
    errorHandler,
    notFoundHandler,
    asyncHandler,
};
