/**
 * ============================================================
 * Patient Routes - Queue Management API Endpoints
 * Handles patient CRUD operations and queue management
 * ============================================================
 */

import express from 'express';
import {
  getPatients,
  addPatient,
  addPatientByToken,
  callNextPatient,
  completePatient,
  removePatient,
  getPatientByToken,
  getQueueStatus,
  getWaitingRoom,
  updatePatient
} from '../controllers/patientController.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { validatePatient, validateTokenNumber, validateObjectId, validatePagination } from '../middleware/validation.js';

const router = express.Router();

// Public routes (for patient tracking and waiting room displays)
router.get('/token/:tokenNumber', getPatientByToken);
router.get('/queue-status', getQueueStatus);
router.get('/waiting-room', getWaitingRoom);

// Protected routes - require authentication
router.use(authenticate);

// Main patient operations
router.get('/', validatePagination, getPatients);
router.post('/', validatePatient, addPatient);
router.post('/token', validateTokenNumber, addPatientByToken);

// Queue management operations
router.put('/call-next', callNextPatient);
router.put('/:id/complete', validateObjectId(), completePatient);
router.put('/:id', validateObjectId(), updatePatient);
router.delete('/:id', validateObjectId(), removePatient);

export default router;