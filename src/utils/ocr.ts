import { createWorker } from 'tesseract.js';
import { ocrAPI } from '@/services/api';
import type { OCRResult } from '@/store/types';

/**
 * Process an image and attempt to extract a token number.
 * Uses the backend API for OCR processing with Tesseract.js.
 */
export async function processTokenImage(file: File): Promise<OCRResult> {
  try {
    // Use backend API for OCR processing
    const result = await ocrAPI.uploadImage(file);
    
    return {
      tokenNumber: result.tokenNumber,
      confidence: result.confidence,
      rawText: result.rawText,
      success: result.success,
    };
  } catch (error) {
    console.error('OCR processing failed:', error);
    
    return {
      tokenNumber: null,
      confidence: 0,
      rawText: error instanceof Error ? error.message : 'OCR processing failed',
      success: false,
    };
  }
}

/**
 * Process base64 image data
 */
export async function processBase64Image(imageData: string, filename?: string): Promise<OCRResult> {
  try {
    const result = await ocrAPI.processBase64(imageData, filename);
    
    return {
      tokenNumber: result.tokenNumber,
      confidence: result.confidence,
      rawText: result.rawText,
      success: result.success,
    };
  } catch (error) {
    console.error('OCR processing failed:', error);
    
    return {
      tokenNumber: null,
      confidence: 0,
      rawText: error instanceof Error ? error.message : 'OCR processing failed',
      success: false,
    };
  }
}

/**
 * Validate extracted token number
 */
export function validateTokenNumber(value: string | number): number | null {
  const num = typeof value === 'string' ? parseInt(value, 10) : value;
  if (isNaN(num) || num < 1 || num > 9999) return null;
  return num;
}

/**
 * Get OCR system status
 */
export async function getOCRStatus() {
  try {
    return await ocrAPI.getStatus();
  } catch (error) {
    console.error('Failed to get OCR status:', error);
    return null;
  }
}
