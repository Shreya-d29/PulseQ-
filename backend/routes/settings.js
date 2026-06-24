/**
 * ============================================================
 * Settings Routes - System Configuration API Endpoints
 * Handles clinic settings and preferences
 * ============================================================
 */

import express from 'express';
import Settings from '../models/Settings.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateSettings } from '../middleware/validation.js';
import { catchAsync, AppError } from '../middleware/errorHandler.js';

const router = express.Router();

// Protected routes - require authentication
router.use(authenticate);

// @desc    Get current settings
// @route   GET /api/settings
// @access  Private
const getSettings = catchAsync(async (req, res) => {
  const settings = await Settings.getCurrentSettings();
  
  res.status(200).json({
    success: true,
    data: {
      settings
    }
  });
});

// @desc    Update settings
// @route   PUT /api/settings
// @access  Private (Admin/Receptionist)
const updateSettings = catchAsync(async (req, res) => {
  const updates = req.body;
  
  const settings = await Settings.updateSettings(updates);
  
  res.status(200).json({
    success: true,
    message: 'Settings updated successfully',
    data: {
      settings
    }
  });
});

// @desc    Get operating hours
// @route   GET /api/settings/hours
// @access  Private
const getOperatingHours = catchAsync(async (req, res) => {
  const settings = await Settings.getCurrentSettings();
  
  res.status(200).json({
    success: true,
    data: {
      operatingHours: settings.operatingHours,
      isCurrentlyOpen: settings.isClinicOpen(),
      nextOpeningTime: settings.getNextOpeningTime()
    }
  });
});

// @desc    Update operating hours
// @route   PUT /api/settings/hours
// @access  Private (Admin)
const updateOperatingHours = catchAsync(async (req, res, next) => {
  const { operatingHours } = req.body;
  
  if (!operatingHours || typeof operatingHours !== 'object') {
    return next(new AppError('Invalid operating hours format', 400, 'INVALID_HOURS'));
  }
  
  // Validate operating hours structure
  const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
  
  for (const day of days) {
    if (operatingHours[day]) {
      const dayHours = operatingHours[day];
      
      if (typeof dayHours.closed !== 'boolean') {
        return next(new AppError(`Invalid closed status for ${day}`, 400, 'INVALID_HOURS'));
      }
      
      if (!dayHours.closed) {
        if (!timeRegex.test(dayHours.start) || !timeRegex.test(dayHours.end)) {
          return next(new AppError(`Invalid time format for ${day}`, 400, 'INVALID_TIME_FORMAT'));
        }
        
        // Check if start time is before end time
        const [startHour, startMin] = dayHours.start.split(':').map(Number);
        const [endHour, endMin] = dayHours.end.split(':').map(Number);
        const startMinutes = startHour * 60 + startMin;
        const endMinutes = endHour * 60 + endMin;
        
        if (startMinutes >= endMinutes) {
          return next(new AppError(`Start time must be before end time for ${day}`, 400, 'INVALID_TIME_RANGE'));
        }
      }
    }
  }
  
  const settings = await Settings.updateSettings({ operatingHours });
  
  res.status(200).json({
    success: true,
    message: 'Operating hours updated successfully',
    data: {
      operatingHours: settings.operatingHours
    }
  });
});

// @desc    Reset settings to defaults
// @route   POST /api/settings/reset
// @access  Private (Admin)
const resetSettings = catchAsync(async (req, res) => {
  // Delete current settings to trigger default creation
  await Settings.deleteMany({});
  
  // Get new default settings
  const settings = await Settings.getCurrentSettings();
  
  res.status(200).json({
    success: true,
    message: 'Settings reset to defaults successfully',
    data: {
      settings
    }
  });
});

// Routes
router.get('/', getSettings);
router.put('/', authorize('admin', 'receptionist'), validateSettings, updateSettings);
router.get('/hours', getOperatingHours);
router.put('/hours', authorize('admin'), updateOperatingHours);
router.post('/reset', authorize('admin'), resetSettings);

export default router;