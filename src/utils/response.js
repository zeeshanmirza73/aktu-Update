/**
 * Standard API Response Utilities
 * Mobile-friendly with error codes
 */

const errorCodes = require('./errorCodes');

// Success response
const success = (res, data = null, message = 'Success', statusCode = 200) => {
    return res.status(statusCode).json({
        success: true,
        message,
        data,
    });
};

// Created response (201)
const created = (res, data = null, message = 'Resource created successfully') => {
    return success(res, data, message, 201);
};

// Error response with code
const error = (res, message = 'An error occurred', statusCode = 500, errorCode = null, errors = null) => {
    const response = {
        success: false,
        message,
        errorCode: errorCode || errorCodes.INTERNAL_ERROR,
    };

    if (errors) {
        response.errors = errors;
    }

    return res.status(statusCode).json(response);
};

// Not found response (404)
const notFound = (res, message = 'Resource not found', errorCode = null) => {
    return error(res, message, 404, errorCode || errorCodes.RESOURCE_NOT_FOUND);
};

// Bad request response (400)
const badRequest = (res, message = 'Bad request', errorCode = null, errors = null) => {
    return error(res, message, 400, errorCode || errorCodes.BAD_REQUEST, errors);
};

// Unauthorized response (401)
const unauthorized = (res, message = 'Unauthorized', errorCode = null) => {
    return error(res, message, 401, errorCode || errorCodes.AUTH_TOKEN_INVALID);
};

// Forbidden response (403)
const forbidden = (res, message = 'Forbidden', errorCode = null) => {
    return error(res, message, 403, errorCode || errorCodes.AUTH_FORBIDDEN);
};

// Validation error response (422)
const validationError = (res, errors, message = 'Validation failed', errorCode = null) => {
    return error(res, message, 422, errorCode || errorCodes.VALIDATION_INVALID_FORMAT, errors);
};

// Conflict response (409)
const conflict = (res, message = 'Resource already exists', errorCode = null) => {
    return error(res, message, 409, errorCode || errorCodes.USER_ALREADY_EXISTS);
};

// Paginated response
const paginated = (res, data, pagination, message = 'Success') => {
    return res.status(200).json({
        success: true,
        message,
        data,
        meta: {
            page: pagination.page,
            limit: pagination.limit,
            total: pagination.total,
            totalPages: pagination.totalPages,
        },
    });
};

module.exports = {
    success,
    created,
    error,
    notFound,
    badRequest,
    unauthorized,
    forbidden,
    validationError,
    conflict,
    paginated,
    errorCodes,
};
