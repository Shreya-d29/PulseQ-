/**
 * ============================================================
 * Pulse Companion Routes - AI Assistant API Endpoints
 * Handles AI companion messages and doctor delay requests
 * ============================================================
 */

import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { catchAsync, AppError } from '../middleware/errorHandler.js';
import companionService from '../services/companionService.js';
import guardianService from '../services/guardianService.js';
import { getIO } from '../socket/socketHandlers.js';

const router = express.Router();

// Companion routes - PUBLIC access to companion messages
router.post('/message', catchAsync(async (req, res) => {
  const { message, userRole } = req.body;
  const userId = req.user?.id || 'anonymous';

  if (!message || !message.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Message is required'
    });
  }

  if (!userRole) {
    return res.status(400).json({
      success: false,
      message: 'User role is required'
    });
  }

  try {
    const response = await companionService.processMessage(
      message.trim(),
      userRole,
      userId
    );

    res.status(200).json({
      success: true,
      data: response
    });
  } catch (error) {
    console.error('Companion message processing error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process message'
    });
  }
}));

// @desc    Handle doctor delay request
// @route   POST /api/companion/doctor-delay
// @access  Private (Doctor/Admin)
router.post('/doctor-delay', authenticate, catchAsync(async (req, res) => {
  const { minutes } = req.body;
  const doctorId = req.user.id;

  // Validate minutes
  if (!minutes || isNaN(minutes) || minutes < 1 || minutes > 60) {
    return res.status(400).json({
      success: false,
      message: 'Invalid minutes. Must be between 1 and 60.'
    });
  }

  // Check user role
  if (req.user.role !== 'doctor' && req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Only doctors can request consultation delays'
    });
  }

  try {
    const result = await companionService.handleDoctorDelay(minutes, doctorId);
    
    // Also trigger Guardian analysis for the delay
    const io = getIO();
    if (io) {
      await guardianService.handleDoctorDelay(minutes, doctorId, io);
    }

    res.status(200).json({
      success: result.success,
      message: result.message
    });
  } catch (error) {
    console.error('Doctor delay error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process doctor delay request'
    });
  }
}));

// @desc    Get companion conversation history
// @route   GET /api/companion/history
// @access  Private
router.get('/history', catchAsync(async (req, res) => {
  // In production, fetch from database
  // For now, return empty history
  res.status(200).json({
    success: true,
    data: {
      conversations: [],
      totalCount: 0
    }
  });
}));

// @desc    Clear companion conversation history
// @route   DELETE /api/companion/history
// @access  Private
router.delete('/history', catchAsync(async (req, res) => {
  // In production, clear user's conversation history from database
  res.status(200).json({
    success: true,
    message: 'Conversation history cleared'
  });
}));

// @desc    Get companion status and capabilities
// @route   GET /api/companion/status
// @access  Private
router.get('/status', catchAsync(async (req, res) => {
  const status = {
    available: true,
    version: '1.0.0',
    capabilities: {
      textChat: true,
      voiceInput: true,
      contextAware: true,
      roleBasedResponses: true,
      realTimeData: true
    },
    supportedRoles: ['patient', 'receptionist', 'doctor'],
    languages: ['en', 'hi', 'mr'],
    lastUpdate: new Date()
  };

  res.status(200).json({
    success: true,
    data: status
  });
}));

// @desc    Process quick action request
// @route   POST /api/companion/quick-action
// @access  Private
router.post('/quick-action', catchAsync(async (req, res) => {
  const { actionType, parameters } = req.body;
  const userId = req.user.id;
  const userRole = req.user.role;

  if (!actionType) {
    return res.status(400).json({
      success: false,
      message: 'Action type is required'
    });
  }

  try {
    let result;

    switch (actionType) {
      case 'queue_status':
        result = await companionService.processMessage(
          'How many patients are waiting?',
          userRole,
          userId
        );
        break;

      case 'next_patient':
        result = await companionService.processMessage(
          'Who is the next patient?',
          userRole,
          userId
        );
        break;

      case 'emergency_check':
        result = await companionService.processMessage(
          'Any emergency cases?',
          userRole,
          userId
        );
        break;

      case 'longest_wait':
        result = await companionService.processMessage(
          'Who has been waiting the longest?',
          userRole,
          userId
        );
        break;

      case 'my_wait_time':
        result = await companionService.processMessage(
          'How long is my wait?',
          userRole,
          userId
        );
        break;

      default:
        return res.status(400).json({
          success: false,
          message: `Unknown action type: ${actionType}`
        });
    }

    res.status(200).json({
      success: true,
      data: result
    });

  } catch (error) {
    console.error('Quick action processing error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process quick action'
    });
  }
}));

// @desc    Get companion suggestions
// @route   GET /api/companion/suggestions
// @access  Public
router.get('/suggestions', catchAsync(async (req, res) => {
  const { userRole = 'receptionist' } = req.query;
  
  // Generate role-based suggestions
  let suggestions = [];

  switch (userRole) {
    case 'patient':
      suggestions = [
        { text: 'How long is my wait?', icon: 'clock' },
        { text: 'Who is being served?', icon: 'user' },
        { text: 'Can I leave for a moment?', icon: 'door-open' },
        { text: 'Any emergency cases ahead?', icon: 'alert-triangle' }
      ];
      break;

    case 'receptionist':
      suggestions = [
        { text: 'How many patients are waiting?', icon: 'users' },
        { text: 'Who has waited the longest?', icon: 'clock' },
        { text: 'Any emergency cases?', icon: 'alert-triangle' },
        { text: 'What is the peak hour today?', icon: 'trending-up' },
        { text: 'Is the queue overloaded?', icon: 'bar-chart' }
      ];
      break;

    case 'doctor':
      suggestions = [
        { text: 'Queue status', icon: 'clipboard' },
        { text: 'Next patient priority', icon: 'user-check' },
        { text: 'How many emergencies?', icon: 'alert-triangle' },
        { text: 'Need more time', icon: 'clock' }
      ];
      break;

    default:
      suggestions = [
        { text: 'How can I help you?', icon: 'help-circle' }
      ];
  }

  res.status(200).json({
    success: true,
    data: {
      suggestions,
      userRole,
      timestamp: new Date()
    }
  });
}));

export default router;