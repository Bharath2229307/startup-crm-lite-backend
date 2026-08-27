import { errorResponse } from '../utils/apiResponse.js';

/**
 * Global Express Error Handler.
 * Express recognizes this as an error handler because it has 4 parameters.
 * Must be registered as the very last middleware in the application.
 */
export const errorHandler = (err, req, res, next) => {
  let statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  let message = err.message || 'Server error';
  let errors = null;

  // 1. Mongoose ValidationError
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation Error';
    // Extract field-by-field error messages
    errors = Object.values(err.errors).map(val => val.message);
  }

  // 2. Mongoose CastError (e.g. invalid ObjectId format)
  if (err.name === 'CastError') {
    statusCode = 404;
    message = 'Resource not found';
  }

  // 3. MongoDB Duplicate Key Error (code 11000)
  if (err.code === 11000) {
    statusCode = 409;
    // Attempt to extract the field that caused the duplicate error
    const field = Object.keys(err.keyValue)[0];
    message = field === 'email' 
      ? 'Email already exists' 
      : `${field.charAt(0).toUpperCase() + field.slice(1)} already exists`;
  }

  // 4. JWT Errors
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Not authorized to access this route. Invalid token.';
  }
  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Not authorized to access this route. Token expired.';
  }

  // Check if it's somehow still a 200 status code, force to 500
  if (statusCode === 200) {
    statusCode = 500;
  }

  // Development mode: Include stack trace for debugging
  if (process.env.NODE_ENV === 'development') {
    return res.status(statusCode).json({
      success: false,
      message,
      errors,
      stack: err.stack
    });
  }

  // Production mode: Never leak stack traces, use global util
  return errorResponse(res, message, statusCode, errors);
};
