/**
 * ============================================================
 * Validation Middleware - Request Data Validation
 * Validates and sanitizes incoming request data
 * ============================================================
 */

import { AppError } from './errorHandler.js';

// Phone number validation regex (supports various formats)
const phoneRegex = /^[\+]?[1-9][\d]{0,15}$/;

// Email validation regex
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Validate patient creation data
export const validatePatient = (req, res, next) => {
  const { name, phone, priority } = req.body;
  
  // Validate required fields
  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    return next(new AppError('Patient name is required and must be a non-empty string', 400, 'INVALID_NAME'));
  }
  
  // Validate name length
  if (name.trim().length > 100) {
    return next(new AppError('Patient name must not exceed 100 characters', 400, 'NAME_TOO_LONG'));
  }
  
  // Validate phone (optional but must be valid if provided)
  if (phone && phone.trim().length > 0) {
    const cleanPhone = phone.replace(/[\s\-\(\)]/g, ''); // Remove common formatting
    if (!phoneRegex.test(cleanPhone)) {
      return next(new AppError('Invalid phone number format', 400, 'INVALID_PHONE'));
    }
    if (cleanPhone.length > 15) {
      return next(new AppError('Phone number too long', 400, 'PHONE_TOO_LONG'));
    }
  }
  
  // Validate priority
  const validPriorities = ['normal', 'senior', 'emergency'];
  if (priority && !validPriorities.includes(priority)) {
    return next(new AppError(`Priority must be one of: ${validPriorities.join(', ')}`, 400, 'INVALID_PRIORITY'));
  }
  
  // Sanitize data
  req.body.name = name.trim();
  req.body.phone = phone ? phone.trim() : '';
  req.body.priority = priority || 'normal';
  
  next();
};

// Validate token number for OCR
export const validateTokenNumber = (req, res, next) => {
  const { tokenNumber, name } = req.body;
  
  // Validate token number
  const token = parseInt(tokenNumber);
  if (!tokenNumber || isNaN(token) || token < 1 || token > 9999) {
    return next(new AppError('Token number must be between 1 and 9999', 400, 'INVALID_TOKEN_NUMBER'));
  }
  
  // Validate name if provided
  if (name) {
    if (typeof name !== 'string' || name.trim().length === 0) {
      return next(new AppError('Name must be a non-empty string', 400, 'INVALID_NAME'));
    }
    if (name.trim().length > 100) {
      return next(new AppError('Name must not exceed 100 characters', 400, 'NAME_TOO_LONG'));
    }
    req.body.name = name.trim();
  }
  
  req.body.tokenNumber = token;
  next();
};

// Validate user login data
export const validateLogin = (req, res, next) => {
  const { username, password } = req.body;
  
  // Validate username
  if (!username || typeof username !== 'string' || username.trim().length === 0) {
    return next(new AppError('Username is required', 400, 'MISSING_USERNAME'));
  }
  
  if (username.trim().length < 3) {
    return next(new AppError('Username must be at least 3 characters', 400, 'USERNAME_TOO_SHORT'));
  }
  
  // Validate password
  if (!password || typeof password !== 'string' || password.length === 0) {
    return next(new AppError('Password is required', 400, 'MISSING_PASSWORD'));
  }
  
  if (password.length < 6) {
    return next(new AppError('Password must be at least 6 characters', 400, 'PASSWORD_TOO_SHORT'));
  }
  
  // Sanitize username
  req.body.username = username.trim().toLowerCase();
  
  next();
};

// Validate user creation/update data
export const validateUser = (req, res, next) => {
  const { username, password, email, fullName, role } = req.body;
  
  // Validate username
  if (!username || typeof username !== 'string' || username.trim().length === 0) {
    return next(new AppError('Username is required', 400, 'MISSING_USERNAME'));
  }
  
  if (username.trim().length < 3 || username.trim().length > 30) {
    return next(new AppError('Username must be between 3 and 30 characters', 400, 'INVALID_USERNAME_LENGTH'));
  }
  
  // Validate password (for new users or password updates)
  if (password !== undefined) {
    if (typeof password !== 'string' || password.length < 6) {
      return next(new AppError('Password must be at least 6 characters', 400, 'INVALID_PASSWORD'));
    }
    if (password.length > 128) {
      return next(new AppError('Password too long', 400, 'PASSWORD_TOO_LONG'));
    }
  }
  
  // Validate email if provided
  if (email) {
    if (!emailRegex.test(email.trim())) {
      return next(new AppError('Invalid email format', 400, 'INVALID_EMAIL'));
    }
    if (email.trim().length > 100) {
      return next(new AppError('Email too long', 400, 'EMAIL_TOO_LONG'));
    }
    req.body.email = email.trim().toLowerCase();
  }
  
  // Validate full name if provided
  if (fullName) {
    if (typeof fullName !== 'string' || fullName.trim().length === 0) {
      return next(new AppError('Full name must be a non-empty string', 400, 'INVALID_FULL_NAME'));
    }
    if (fullName.trim().length > 100) {
      return next(new AppError('Full name too long', 400, 'FULL_NAME_TOO_LONG'));
    }
    req.body.fullName = fullName.trim();
  }
  
  // Validate role if provided
  const validRoles = ['receptionist', 'doctor', 'admin'];
  if (role && !validRoles.includes(role)) {
    return next(new AppError(`Role must be one of: ${validRoles.join(', ')}`, 400, 'INVALID_ROLE'));
  }
  
  // Sanitize username
  req.body.username = username.trim().toLowerCase();
  
  next();
};

// Validate settings update
export const validateSettings = (req, res, next) => {
  const { averageConsultationTime, maxQueueSize, defaultLanguage, ocrConfidenceThreshold } = req.body;
  
  // Validate consultation time
  if (averageConsultationTime !== undefined) {
    const time = parseInt(averageConsultationTime);
    if (isNaN(time) || time < 5 || time > 120) {
      return next(new AppError('Average consultation time must be between 5 and 120 minutes', 400, 'INVALID_CONSULTATION_TIME'));
    }
    req.body.averageConsultationTime = time;
  }
  
  // Validate max queue size
  if (maxQueueSize !== undefined) {
    const size = parseInt(maxQueueSize);
    if (isNaN(size) || size < 10 || size > 500) {
      return next(new AppError('Max queue size must be between 10 and 500', 400, 'INVALID_QUEUE_SIZE'));
    }
    req.body.maxQueueSize = size;
  }
  
  // Validate language
  const validLanguages = ['en', 'hi', 'mr'];
  if (defaultLanguage && !validLanguages.includes(defaultLanguage)) {
    return next(new AppError(`Language must be one of: ${validLanguages.join(', ')}`, 400, 'INVALID_LANGUAGE'));
  }
  
  // Validate OCR confidence threshold
  if (ocrConfidenceThreshold !== undefined) {
    const threshold = parseInt(ocrConfidenceThreshold);
    if (isNaN(threshold) || threshold < 30 || threshold > 95) {
      return next(new AppError('OCR confidence threshold must be between 30 and 95', 400, 'INVALID_OCR_THRESHOLD'));
    }
    req.body.ocrConfidenceThreshold = threshold;
  }
  
  next();
};

// Validate MongoDB ObjectId
export const validateObjectId = (paramName = 'id') => {
  return (req, res, next) => {
    const id = req.params[paramName];
    
    // Basic ObjectId format check (24 character hex string)
    const objectIdRegex = /^[0-9a-fA-F]{24}$/;
    
    if (!objectIdRegex.test(id)) {
      return next(new AppError('Invalid ID format', 400, 'INVALID_ID_FORMAT'));
    }
    
    next();
  };
};

// Validate query parameters for pagination
export const validatePagination = (req, res, next) => {
  const { page, limit, sort } = req.query;
  
  // Validate page
  if (page) {
    const pageNum = parseInt(page);
    if (isNaN(pageNum) || pageNum < 1) {
      return next(new AppError('Page must be a positive integer', 400, 'INVALID_PAGE'));
    }
    req.query.page = pageNum;
  }
  
  // Validate limit
  if (limit) {
    const limitNum = parseInt(limit);
    if (isNaN(limitNum) || limitNum < 1 || limitNum > 100) {
      return next(new AppError('Limit must be between 1 and 100', 400, 'INVALID_LIMIT'));
    }
    req.query.limit = limitNum;
  }
  
  // Validate sort
  if (sort) {
    const validSortFields = ['tokenNumber', 'name', 'priority', 'status', 'arrivalTime', 'createdAt'];
    const sortField = sort.replace(/^-/, ''); // Remove desc prefix
    
    if (!validSortFields.includes(sortField)) {
      return next(new AppError(`Sort field must be one of: ${validSortFields.join(', ')}`, 400, 'INVALID_SORT_FIELD'));
    }
  }
  
  next();
};