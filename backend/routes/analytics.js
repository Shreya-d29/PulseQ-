/**
 * ============================================================
 * Analytics Routes - Performance Metrics API Endpoints
 * Handles analytics data retrieval and reporting
 * ============================================================
 */

import express from 'express';
import {
  getTodayAnalytics,
  getAnalyticsRange,
  getInsights,
  getPeakHoursAnalysis,
  getWaitTimeAnalysis,
  exportAnalytics
} from '../controllers/analyticsController.js';
import { authenticate, authorize, requirePermission } from '../middleware/auth.js';

const router = express.Router();

// Protected routes - require authentication
router.use(authenticate);

// Basic analytics routes
router.get('/', requirePermission('viewAnalytics'), getTodayAnalytics);
router.get('/range', requirePermission('viewAnalytics'), getAnalyticsRange);
router.get('/insights', requirePermission('viewAnalytics'), getInsights);

// Detailed analysis routes
router.get('/peak-hours', requirePermission('viewAnalytics'), getPeakHoursAnalysis);
router.get('/wait-times', requirePermission('viewAnalytics'), getWaitTimeAnalysis);

// Export functionality (admin only)
router.get('/export', authorize('admin'), exportAnalytics);

export default router;