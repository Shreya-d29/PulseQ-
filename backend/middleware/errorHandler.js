/**
 * ============================================================
 * Error Handling Middleware - Centralized Error Processing
 * Handles and formats errors consistently across the application
 * ============================================================
 */

import mongoose from 'mongoose';

// Custom error class for application errors
export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

// MongoDB duplicate key error handler
const handleDuplicateKeyError = (error) => {
  const field = Object.keys(error.keyValue)[0];
  const value = error.keyValue[field];
  
  let message = `Duplicate value for field: ${field}`;
  
  // Specific messages for known fields
  switch (field) {
    case 'tokenNumber':
      message = `Token number ${value} already exists in the queue`;
      break;
    case 'username':
      message = `Username '${value}' is already taken`;
      break;
    case 'email':
      message = `Email '${value}' is already registered`;
      break;
    default:
      message = `The ${field} '${value}' already exists`;
  }
  
  return new AppError(message, 400, 'DUPLICATE_VALUE');
};

// MongoDB validation error handler
const handleValidationError = (error) => {
  const errors = Object.values(error.errors).map(err => {
    switch (err.kind) {
      case 'required':
        return `${err.path} is required`;
      case 'min':
        return `${err.path} must be at least ${err.properties.min}`;
      case 'max':
        return `${err.path} must not exceed ${err.properties.max}`;
      case 'enum':
        return `${err.path} must be one of: ${err.properties.enumValues.join(', ')}`;
      case 'minlength':
        return `${err.path} must be at least ${err.properties.minlength} characters`;
      case 'maxlength':
        return `${err.path} must not exceed ${err.properties.maxlength} characters`;
      default:
        return err.message;
    }
  });
  
  return new AppError(`Validation Error: ${errors.join(', ')}`, 400, 'VALIDATION_ERROR');
};

// MongoDB cast error handler (invalid ObjectId, etc.)
const handleCastError = (error) => {
  const message = `Invalid ${error.path}: ${error.value}`;
  return new AppError(message, 400, 'INVALID_ID');
};

// JWT error handlers
const handleJWTError = () => {
  return new AppError('Invalid authentication token', 401, 'INVALID_TOKEN');
};

const handleJWTExpiredError = () => {
  return new AppError('Authentication token has expired', 401, 'TOKEN_EXPIRED');
};

// Development error response
const sendErrorDev = (err, res) => {
  res.status(err.statusCode).json({
    success: false,
    error: {
      message: err.message,
      code: err.code,
      statusCode: err.statusCode,
      stack: err.stack,
      ...err
    }
  });
};

// Production error response
const sendErrorProd = (err, res) => {
  // Operational errors: send message to client
  if (err.isOperational) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      code: err.code
    });
  } 
  // Programming or unknown errors: don't leak details
  else {
    console.error('ERROR:', err);
    res.status(500).json({
      success: false,
      message: 'Something went wrong on our end',
      code: 'INTERNAL_ERROR'
    });
  }
};

// Main error handling middleware
export const errorHandler = (err, req, res, next) => {
  // Set default error values
  err.statusCode = err.statusCode || 500;
  err.code = err.code || 'INTERNAL_ERROR';

  let error = { ...err };
  error.message = err.message;

  // Log error for debugging
  if (process.env.NODE_ENV === 'development') {
    console.error('Error Details:', {
      message: err.message,
      code: err.code,
      statusCode: err.statusCode,
      stack: err.stack,
      path: req.path,
      method: req.method,
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });
  }

  // Handle specific MongoDB errors
  if (error.code === 11000) {
    error = handleDuplicateKeyError(error);
  }
  
  if (error instanceof mongoose.Error.ValidationError) {
    error = handleValidationError(error);
  }
  
  if (error instanceof mongoose.Error.CastError) {
    error = handleCastError(error);
  }

  // Handle JWT errors
  if (error.name === 'JsonWebTokenError') {
    error = handleJWTError();
  }
  
  if (error.name === 'TokenExpiredError') {
    error = handleJWTExpiredError();
  }

  // Handle Multer errors (file upload)
  if (error.code === 'LIMIT_FILE_SIZE') {
    error = new AppError('File too large. Maximum size is 5MB', 413, 'FILE_TOO_LARGE');
  }
  
  if (error.code === 'LIMIT_UNEXPECTED_FILE') {
    error = new AppError('Unexpected file field', 400, 'INVALID_FILE_FIELD');
  }

  // Send appropriate response based on environment
  if (process.env.NODE_ENV === 'development') {
    sendErrorDev(error, res);
  } else {
    sendErrorProd(error, res);
  }
};

// Async error wrapper - catches promise rejections
export const catchAsync = (fn) => {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
};

// 404 handler
export const notFound = (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`,
    code: 'ROUTE_NOT_FOUND'
  });
};