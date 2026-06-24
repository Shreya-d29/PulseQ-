/**
 * ============================================================
 * OCR Controller - Image Processing for Token Recognition
 * Handles image upload and Tesseract.js OCR processing
 * ============================================================
 */

import { createWorker } from 'tesseract.js';
import fs from 'fs/promises';
import path from 'path';
import { AppError, catchAsync } from '../middleware/errorHandler.js';
import Settings from '../models/Settings.js';

// Initialize Tesseract worker (lazy loading)
let ocrWorker = null;

const initializeOCR = async () => {
  if (!ocrWorker) {
    ocrWorker = await createWorker({
      logger: m => {
        if (process.env.NODE_ENV === 'development') {
          console.log(`OCR: ${m.status} - ${m.progress * 100}%`);
        }
      }
    });
    
    await ocrWorker.loadLanguage('eng+hin'); // English + Hindi
    await ocrWorker.initialize('eng+hin');
    
    // Optimize for number recognition
    await ocrWorker.setParameters({
      'tessedit_char_whitelist': '0123456789TokenNumber#', // Only allow these characters
      'tessedit_pageseg_mode': '6', // Single block of text
      'tessjs_create_hocr': '0',
      'tessjs_create_tsv': '0'
    });
  }
  return ocrWorker;
};

// @desc    Process image and extract token number
// @route   POST /api/ocr/upload
// @access  Private
export const uploadAndProcessImage = catchAsync(async (req, res, next) => {
  if (!req.file) {
    return next(new AppError('No image file uploaded', 400, 'NO_FILE'));
  }

  const filePath = req.file.path;
  const originalName = req.file.originalname;

  try {
    // Initialize OCR worker
    const worker = await initializeOCR();
    
    // Process the image
    console.log(`Processing OCR for file: ${originalName}`);
    const { data: { text, confidence } } = await worker.recognize(filePath);
    
    console.log(`OCR Text: "${text}" with confidence: ${confidence}%`);

    // Extract token number from the OCR text
    const extractedData = extractTokenNumber(text, confidence);
    
    // Get settings for confidence threshold
    const settings = await Settings.getCurrentSettings();
    const isConfident = extractedData.confidence >= settings.ocrConfidenceThreshold;

    // Clean up uploaded file
    await fs.unlink(filePath);

    res.status(200).json({
      success: true,
      message: 'Image processed successfully',
      data: {
        ...extractedData,
        isConfident,
        threshold: settings.ocrConfidenceThreshold,
        originalFilename: originalName
      }
    });

  } catch (error) {
    // Clean up file in case of error
    try {
      await fs.unlink(filePath);
    } catch (unlinkError) {
      console.error('Error cleaning up file:', unlinkError);
    }

    console.error('OCR processing error:', error);
    return next(new AppError('Failed to process image', 500, 'OCR_PROCESSING_ERROR'));
  }
});

// @desc    Process base64 image data
// @route   POST /api/ocr/process
// @access  Private
export const processBase64Image = catchAsync(async (req, res, next) => {
  const { imageData, filename } = req.body;

  if (!imageData) {
    return next(new AppError('No image data provided', 400, 'NO_IMAGE_DATA'));
  }

  // Validate base64 format
  const base64Regex = /^data:image\/(png|jpg|jpeg|gif|bmp);base64,/;
  if (!base64Regex.test(imageData)) {
    return next(new AppError('Invalid image format. Use base64 encoded image.', 400, 'INVALID_IMAGE_FORMAT'));
  }

  try {
    // Initialize OCR worker
    const worker = await initializeOCR();
    
    // Process the base64 image directly
    console.log(`Processing OCR for base64 image: ${filename || 'unknown'}`);
    const { data: { text, confidence } } = await worker.recognize(imageData);
    
    console.log(`OCR Text: "${text}" with confidence: ${confidence}%`);

    // Extract token number from the OCR text
    const extractedData = extractTokenNumber(text, confidence);
    
    // Get settings for confidence threshold
    const settings = await Settings.getCurrentSettings();
    const isConfident = extractedData.confidence >= settings.ocrConfidenceThreshold;

    res.status(200).json({
      success: true,
      message: 'Image processed successfully',
      data: {
        ...extractedData,
        isConfident,
        threshold: settings.ocrConfidenceThreshold,
        originalFilename: filename || 'base64-image'
      }
    });

  } catch (error) {
    console.error('OCR processing error:', error);
    return next(new AppError('Failed to process image', 500, 'OCR_PROCESSING_ERROR'));
  }
});

// @desc    Get OCR processing status
// @route   GET /api/ocr/status
// @access  Private
export const getOCRStatus = catchAsync(async (req, res) => {
  const settings = await Settings.getCurrentSettings();
  
  res.status(200).json({
    success: true,
    data: {
      ocrEnabled: settings.ocrEnabled,
      confidenceThreshold: settings.ocrConfidenceThreshold,
      supportedFormats: ['PNG', 'JPG', 'JPEG', 'GIF', 'BMP'],
      maxFileSize: process.env.MAX_FILE_SIZE || 5242880, // 5MB
      languages: ['English', 'Hindi'],
      workerInitialized: ocrWorker !== null
    }
  });
});

// @desc    Update OCR settings
// @route   PUT /api/ocr/settings
// @access  Private (Admin)
export const updateOCRSettings = catchAsync(async (req, res, next) => {
  const { ocrEnabled, ocrConfidenceThreshold } = req.body;
  
  const updates = {};
  if (ocrEnabled !== undefined) updates.ocrEnabled = ocrEnabled;
  if (ocrConfidenceThreshold !== undefined) {
    if (ocrConfidenceThreshold < 30 || ocrConfidenceThreshold > 95) {
      return next(new AppError('Confidence threshold must be between 30 and 95', 400, 'INVALID_THRESHOLD'));
    }
    updates.ocrConfidenceThreshold = ocrConfidenceThreshold;
  }

  const settings = await Settings.updateSettings(updates);

  res.status(200).json({
    success: true,
    message: 'OCR settings updated successfully',
    data: {
      ocrEnabled: settings.ocrEnabled,
      ocrConfidenceThreshold: settings.ocrConfidenceThreshold
    }
  });
});

/**
 * Extract token number from OCR text using multiple strategies
 */
function extractTokenNumber(text, ocrConfidence) {
  const cleanText = text.replace(/\s+/g, ' ').trim();
  
  // Strategy 1: Look for explicit "Token" or "Number" patterns
  const tokenPatterns = [
    /token\s*#?\s*(\d+)/i,
    /number\s*#?\s*(\d+)/i,
    /#\s*(\d+)/,
    /token\s*(\d+)/i,
    /no\.?\s*(\d+)/i
  ];

  for (const pattern of tokenPatterns) {
    const match = cleanText.match(pattern);
    if (match) {
      const tokenNum = parseInt(match[1]);
      if (tokenNum >= 1 && tokenNum <= 9999) {
        return {
          tokenNumber: tokenNum,
          confidence: Math.min(95, ocrConfidence + 10), // Boost confidence for pattern match
          rawText: cleanText,
          success: true,
          extractionMethod: 'pattern'
        };
      }
    }
  }

  // Strategy 2: Find the most prominent number in the text
  const numbers = cleanText.match(/\d+/g);
  if (numbers && numbers.length > 0) {
    // Sort numbers by length (longer numbers are more likely to be tokens)
    const sortedNumbers = numbers
      .map(n => parseInt(n))
      .filter(n => n >= 1 && n <= 9999)
      .sort((a, b) => b.toString().length - a.toString().length);

    if (sortedNumbers.length > 0) {
      return {
        tokenNumber: sortedNumbers[0],
        confidence: Math.max(30, ocrConfidence - 20), // Lower confidence for general number
        rawText: cleanText,
        success: true,
        extractionMethod: 'number'
      };
    }
  }

  // Strategy 3: If filename contains a number, use it as fallback
  const filenameNumber = extractNumberFromFilename(cleanText);
  if (filenameNumber) {
    return {
      tokenNumber: filenameNumber,
      confidence: 40, // Low confidence for filename extraction
      rawText: cleanText,
      success: true,
      extractionMethod: 'filename'
    };
  }

  // No token found
  return {
    tokenNumber: null,
    confidence: ocrConfidence,
    rawText: cleanText,
    success: false,
    extractionMethod: 'none'
  };
}

/**
 * Extract number from filename (fallback strategy)
 */
function extractNumberFromFilename(text) {
  // Look for numbers that might be from filename
  const matches = text.match(/\b(\d{1,4})\b/g);
  if (matches) {
    for (const match of matches) {
      const num = parseInt(match);
      if (num >= 1 && num <= 9999) {
        return num;
      }
    }
  }
  return null;
}

// Cleanup function for graceful shutdown
export const cleanupOCR = async () => {
  if (ocrWorker) {
    await ocrWorker.terminate();
    ocrWorker = null;
    console.log('OCR worker terminated');
  }
};