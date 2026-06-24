/**
 * ============================================================
 * OCR Routes - Image Processing API Endpoints
 * Handles image upload and token number extraction
 * ============================================================
 */

import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import {
  uploadAndProcessImage,
  processBase64Image,
  getOCRStatus,
  updateOCRSettings
} from '../controllers/ocrController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const router = express.Router();

// Ensure upload directory exists
const uploadDir = process.env.UPLOAD_PATH || './uploads';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Generate unique filename with timestamp and random string
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const extension = path.extname(file.originalname);
    cb(null, `ocr-${uniqueSuffix}${extension}`);
  }
});

// File filter for images only
const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|gif|bmp/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedTypes.test(file.mimetype);

  if (mimetype && extname) {
    return cb(null, true);
  } else {
    cb(new AppError('Only image files (JPEG, PNG, GIF, BMP) are allowed', 400, 'INVALID_FILE_TYPE'));
  }
};

// Configure multer with limits and filters
const upload = multer({
  storage,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 5 * 1024 * 1024, // 5MB default
    files: 1 // Only allow one file at a time
  },
  fileFilter
});

// Handle multer errors
const handleUploadError = (error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return next(new AppError('File too large. Maximum size is 5MB.', 413, 'FILE_TOO_LARGE'));
    }
    if (error.code === 'LIMIT_FILE_COUNT') {
      return next(new AppError('Too many files. Only one file allowed.', 400, 'TOO_MANY_FILES'));
    }
    if (error.code === 'LIMIT_UNEXPECTED_FILE') {
      return next(new AppError('Unexpected file field.', 400, 'UNEXPECTED_FILE'));
    }
  }
  next(error);
};

// Public route to check OCR status
router.get('/status', getOCRStatus);

// Protected routes - require authentication
router.use(authenticate);

// Image processing routes
router.post('/upload', 
  upload.single('image'), 
  handleUploadError, 
  uploadAndProcessImage
);

router.post('/process', processBase64Image);

// Admin routes for OCR settings
router.put('/settings', 
  authorize('admin', 'receptionist'), 
  updateOCRSettings
);

export default router;