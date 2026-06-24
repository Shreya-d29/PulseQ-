/**
 * ============================================================
 * Pulse Guardian Routes - Intelligent Monitoring API Endpoints
 * Handles Guardian analysis, alerts, and monitoring controls
 * ============================================================
 */

import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { catchAsync, AppError } from '../middleware/errorHandler.js';
import guardianService from '../services/guardianService.js';
import { getIO } from '../socket/socketHandlers.js';

const router = express.Router();

// All guardian routes require authentication
router.use(authenticate);

// @desc    Get current Guardian analysis
// @route   GET /api/guardian/analysis
// @access  Private
router.get('/analysis', catchAsync(async (req, res) => {
  try {
    const analysis = await guardianService.runAnalysis();
    
    res.status(200).json({
      success: true,
      data: analysis
    });
  } catch (error) {
    console.error('Guardian analysis error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to run Guardian analysis'
    });
  }
}));

// @desc    Get Guardian status and metrics
// @route   GET /api/guardian/status
// @access  Private
router.get('/status', catchAsync(async (req, res) => {
  const status = guardianService.getStatus();
  
  res.status(200).json({
    success: true,
    data: {
      ...status,
      version: '1.0.0',
      capabilities: {
        continuousMonitoring: true,
        emergencyDetection: true,
        queueAnalysis: true,
        predictiveAlerts: true,
        realTimeNotifications: true
      },
      monitoringInterval: 15, // seconds
      alertCategories: [
        'emergency',
        'senior_citizen',
        'queue_congestion',
        'doctor_delay',
        'peak_hour',
        'long_consultation',
        'system_health'
      ]
    }
  });
}));

// @desc    Enable/disable Guardian monitoring
// @route   POST /api/guardian/monitoring
// @access  Private (Admin/Receptionist)
router.post('/monitoring', catchAsync(async (req, res) => {
  const { enabled } = req.body;
  
  if (typeof enabled !== 'boolean') {
    return res.status(400).json({
      success: false,
      message: 'enabled parameter must be a boolean'
    });
  }

  // Check user role
  if (req.user.role !== 'admin' && req.user.role !== 'receptionist') {
    return res.status(403).json({
      success: false,
      message: 'Only admin and receptionist can control Guardian monitoring'
    });
  }

  guardianService.setMonitoring(enabled);
  
  // Broadcast monitoring status change
  const io = getIO();
  if (io) {
    io.emit('guardianStatusChange', {
      monitoring: enabled,
      changedBy: req.user.username,
      timestamp: new Date()
    });
  }

  res.status(200).json({
    success: true,
    message: `Guardian monitoring ${enabled ? 'enabled' : 'disabled'}`,
    data: {
      monitoring: enabled,
      timestamp: new Date()
    }
  });
}));

// @desc    Get Guardian alert history
// @route   GET /api/guardian/alerts
// @access  Private
router.get('/alerts', catchAsync(async (req, res) => {
  const { limit = 50, type, severity } = req.query;
  
  // In production, this would fetch from database
  // For now, return mock data based on current analysis
  const analysis = await guardianService.runAnalysis();
  
  let alerts = analysis ? analysis.alerts : [];
  
  // Filter by type if specified
  if (type) {
    alerts = alerts.filter(alert => alert.type === type);
  }
  
  // Filter by severity if specified
  if (severity) {
    alerts = alerts.filter(alert => alert.severity === severity);
  }
  
  // Limit results
  alerts = alerts.slice(0, parseInt(limit));
  
  res.status(200).json({
    success: true,
    data: {
      alerts,
      total: alerts.length,
      filters: { type, severity, limit }
    }
  });
}));

// @desc    Dismiss Guardian alert
// @route   POST /api/guardian/alerts/:alertId/dismiss
// @access  Private
router.post('/alerts/:alertId/dismiss', catchAsync(async (req, res) => {
  const { alertId } = req.params;
  const { reason } = req.body;
  
  // In production, this would update the alert in database
  console.log(`Alert ${alertId} dismissed by ${req.user.username}${reason ? ` - Reason: ${reason}` : ''}`);
  
  res.status(200).json({
    success: true,
    message: 'Alert dismissed successfully',
    data: {
      alertId,
      dismissedBy: req.user.username,
      dismissedAt: new Date(),
      reason: reason || null
    }
  });
}));

// @desc    Get Guardian recommendations
// @route   GET /api/guardian/recommendations
// @access  Private
router.get('/recommendations', catchAsync(async (req, res) => {
  try {
    const analysis = await guardianService.runAnalysis();
    
    const recommendations = analysis ? analysis.recommendations : [];
    
    res.status(200).json({
      success: true,
      data: {
        recommendations,
        generatedAt: new Date(),
        basedOnAnalysis: analysis ? analysis.timestamp : null
      }
    });
  } catch (error) {
    console.error('Guardian recommendations error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate recommendations'
    });
  }
}));

// @desc    Execute Guardian recommendation action
// @route   POST /api/guardian/recommendations/:recommendationId/execute
// @access  Private (Admin/Doctor/Receptionist)
router.post('/recommendations/:recommendationId/execute', catchAsync(async (req, res) => {
  const { recommendationId } = req.params;
  const { parameters } = req.body;
  
  // Check user role
  const allowedRoles = ['admin', 'doctor', 'receptionist'];
  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: 'Insufficient permissions to execute recommendations'
    });
  }

  // In production, this would execute the specific recommendation action
  console.log(`Recommendation ${recommendationId} executed by ${req.user.username}`, parameters);
  
  const io = getIO();
  if (io) {
    io.emit('recommendationExecuted', {
      recommendationId,
      executedBy: req.user.username,
      parameters,
      timestamp: new Date()
    });
  }

  res.status(200).json({
    success: true,
    message: 'Recommendation executed successfully',
    data: {
      recommendationId,
      executedBy: req.user.username,
      executedAt: new Date(),
      parameters
    }
  });
}));

// @desc    Get Guardian health metrics
// @route   GET /api/guardian/metrics
// @access  Private
router.get('/metrics', catchAsync(async (req, res) => {
  try {
    const context = await guardianService.getClinicContext();
    const analysis = await guardianService.analyzeClinicStatus(context);
    
    res.status(200).json({
      success: true,
      data: {
        metrics: analysis.metrics,
        context: {
          totalPatients: context.patients.length,
          waitingPatients: context.waitingPatients.length,
          completedPatients: context.completedPatients.length,
          servingPatient: context.servingPatient ? {
            tokenNumber: context.servingPatient.tokenNumber,
            name: context.servingPatient.name,
            consultationStart: context.servingPatient.consultationStart
          } : null
        },
        timestamp: new Date()
      }
    });
  } catch (error) {
    console.error('Guardian metrics error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch Guardian metrics'
    });
  }
}));

// @desc    Test Guardian alert system
// @route   POST /api/guardian/test-alert
// @access  Private (Admin only)
router.post('/test-alert', catchAsync(async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Only admin can test Guardian alerts'
    });
  }

  const { type = 'info', message = 'Test alert from Guardian system' } = req.body;
  
  const testAlert = {
    id: `test-${Date.now()}`,
    type,
    title: '🧪 Guardian Test Alert',
    message,
    recommendation: 'This is a test alert. No action required.',
    severity: 'low',
    timestamp: new Date()
  };
  
  const io = getIO();
  if (io) {
    io.emit('guardianAlert', testAlert);
  }

  res.status(200).json({
    success: true,
    message: 'Test alert sent successfully',
    data: testAlert
  });
}));

// @desc    Get Guardian system performance
// @route   GET /api/guardian/performance
// @access  Private (Admin only)
router.get('/performance', catchAsync(async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Only admin can view Guardian performance metrics'
    });
  }

  const status = guardianService.getStatus();
  
  res.status(200).json({
    success: true,
    data: {
      uptime: process.uptime(),
      memoryUsage: process.memoryUsage(),
      guardianStatus: status,
      systemInfo: {
        nodeVersion: process.version,
        platform: process.platform,
        pid: process.pid
      },
      timestamp: new Date()
    }
  });
}));

export default router;