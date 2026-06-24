/**
 * ============================================================
 * Patient Controller - Queue Management Operations
 * Handles patient CRUD, queue operations, and real-time updates
 * ============================================================
 */

import Patient from '../models/Patient.js';
import Settings from '../models/Settings.js';
import { AppError, catchAsync } from '../middleware/errorHandler.js';
import { emitQueueUpdate, emitCurrentTokenUpdate } from '../socket/socketHandlers.js';

// @desc    Get all patients with queue information
// @route   GET /api/patients
// @access  Private
export const getPatients = catchAsync(async (req, res) => {
  const { status, priority, date, page = 1, limit = 50 } = req.query;
  
  // Build filter
  const filter = {};
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  
  // Date filtering
  if (date) {
    const targetDate = new Date(date);
    const startOfDay = new Date(targetDate.setHours(0, 0, 0, 0));
    const endOfDay = new Date(targetDate.setHours(23, 59, 59, 999));
    filter.arrivalTime = { $gte: startOfDay, $lte: endOfDay };
  } else {
    // Default to today if no date specified
    const today = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const endOfDay = new Date(today.setHours(23, 59, 59, 999));
    filter.arrivalTime = { $gte: startOfDay, $lte: endOfDay };
  }

  // Get patients with pagination
  const patients = await Patient.find(filter)
    .sort({ status: 1, priority: 1, arrivalTime: 1 }) // serving first, then priority, then FIFO
    .limit(limit * 1)
    .skip((page - 1) * limit);

  const total = await Patient.countDocuments(filter);

  // Separate patients by status for easy frontend consumption
  const waiting = [];
  const serving = [];
  const completed = [];

  patients.forEach(patient => {
    switch (patient.status) {
      case 'waiting':
        waiting.push(patient);
        break;
      case 'serving':
        serving.push(patient);
        break;
      case 'completed':
        completed.push(patient);
        break;
    }
  });

  // Sort waiting patients by priority and arrival time
  const priorityOrder = { 'emergency': 0, 'senior': 1, 'normal': 2 };
  waiting.sort((a, b) => {
    const priorityDiff = priorityOrder[a.priority] - priorityOrder[b.priority];
    if (priorityDiff !== 0) return priorityDiff;
    return new Date(a.arrivalTime) - new Date(b.arrivalTime);
  });

  res.status(200).json({
    success: true,
    data: {
      patients,
      queue: {
        waiting,
        serving: serving[0] || null,
        completed
      },
      pagination: {
        current: parseInt(page),
        pages: Math.ceil(total / limit),
        total,
        hasNext: page * limit < total,
        hasPrev: page > 1
      }
    }
  });
});

// @desc    Add new patient to queue
// @route   POST /api/patients
// @access  Private
export const addPatient = catchAsync(async (req, res, next) => {
  const { name, phone, priority = 'normal' } = req.body;

  // Get next token number
  const tokenNumber = await Patient.getNextTokenNumber();
  
  // Get settings for wait time calculation
  const settings = await Settings.getCurrentSettings();

  // Create patient
  const patient = await Patient.create({
    tokenNumber,
    name,
    phone,
    priority,
    status: 'waiting'
  });

  // Calculate estimated wait time
  patient.estimatedWait = await Patient.calculateEstimatedWait(
    patient._id, 
    settings.averageConsultationTime
  );
  await patient.save();

  // Update wait times for all waiting patients
  await updateAllWaitTimes();

  // Emit socket update
  emitQueueUpdate();

  res.status(201).json({
    success: true,
    message: `Token #${tokenNumber} generated successfully`,
    data: {
      patient
    }
  });
});

// @desc    Add patient by token number (from OCR)
// @route   POST /api/patients/token
// @access  Private
export const addPatientByToken = catchAsync(async (req, res, next) => {
  const { tokenNumber, name = `Patient #${tokenNumber}`, confidence, rawText } = req.body;

  // Check if token already exists
  const existingPatient = await Patient.findOne({ tokenNumber });
  if (existingPatient) {
    return next(new AppError(`Token #${tokenNumber} already exists in queue`, 400, 'TOKEN_EXISTS'));
  }

  // Get settings
  const settings = await Settings.getCurrentSettings();

  // Create patient with OCR metadata
  const patient = await Patient.create({
    tokenNumber,
    name,
    phone: '',
    priority: 'normal',
    status: 'waiting',
    ocrMetadata: {
      confidence,
      rawText,
      imageProcessed: true
    }
  });

  // Calculate estimated wait time
  patient.estimatedWait = await Patient.calculateEstimatedWait(
    patient._id,
    settings.averageConsultationTime
  );
  await patient.save();

  // Update wait times for all waiting patients
  await updateAllWaitTimes();

  // Emit socket update
  emitQueueUpdate();

  res.status(201).json({
    success: true,
    message: `Token #${tokenNumber} added from OCR scan`,
    data: {
      patient
    }
  });
});

// @desc    Call next patient
// @route   PUT /api/patients/call-next
// @access  Private
export const callNextPatient = catchAsync(async (req, res, next) => {
  // Check if someone is already being served
  const currentlyServing = await Patient.findOne({ status: 'serving' });
  if (currentlyServing) {
    return next(new AppError('Complete current patient consultation before calling next', 400, 'PATIENT_ALREADY_SERVING'));
  }

  // Get the next patient in priority order
  const waitingQueue = await Patient.getWaitingQueue();
  
  if (waitingQueue.length === 0) {
    return next(new AppError('No patients waiting in queue', 400, 'EMPTY_QUEUE'));
  }

  const nextPatient = waitingQueue[0];

  // Update patient status to serving
  nextPatient.status = 'serving';
  nextPatient.consultationStart = new Date();
  await nextPatient.save();

  // Update wait times for remaining patients
  await updateAllWaitTimes();

  // Emit socket updates
  emitCurrentTokenUpdate(nextPatient.tokenNumber);
  emitQueueUpdate();

  res.status(200).json({
    success: true,
    message: `Calling Token #${nextPatient.tokenNumber}`,
    data: {
      patient: nextPatient
    }
  });
});

// @desc    Complete patient consultation
// @route   PUT /api/patients/:id/complete
// @access  Private
export const completePatient = catchAsync(async (req, res, next) => {
  const { id } = req.params;

  const patient = await Patient.findById(id);
  if (!patient) {
    return next(new AppError('Patient not found', 404, 'PATIENT_NOT_FOUND'));
  }

  if (patient.status !== 'serving') {
    return next(new AppError('Patient is not currently being served', 400, 'PATIENT_NOT_SERVING'));
  }

  // Complete consultation
  patient.status = 'completed';
  patient.consultationEnd = new Date();
  await patient.save();

  // Update wait times for remaining patients
  await updateAllWaitTimes();

  // Emit socket updates
  emitCurrentTokenUpdate(null); // No one serving now
  emitQueueUpdate();

  res.status(200).json({
    success: true,
    message: `Consultation completed for Token #${patient.tokenNumber}`,
    data: {
      patient,
      consultationDuration: patient.consultationDuration
    }
  });
});

// @desc    Remove patient from queue
// @route   DELETE /api/patients/:id
// @access  Private
export const removePatient = catchAsync(async (req, res, next) => {
  const { id } = req.params;

  const patient = await Patient.findById(id);
  if (!patient) {
    return next(new AppError('Patient not found', 404, 'PATIENT_NOT_FOUND'));
  }

  const tokenNumber = patient.tokenNumber;
  const wasServing = patient.status === 'serving';

  await Patient.findByIdAndDelete(id);

  // Update wait times for remaining patients
  await updateAllWaitTimes();

  // Emit socket updates
  if (wasServing) {
    emitCurrentTokenUpdate(null);
  }
  emitQueueUpdate();

  res.status(200).json({
    success: true,
    message: `Token #${tokenNumber} removed from queue`
  });
});

// @desc    Get patient by token number
// @route   GET /api/patients/token/:tokenNumber
// @access  Public (for patient tracking)
export const getPatientByToken = catchAsync(async (req, res, next) => {
  const { tokenNumber } = req.params;
  
  const token = parseInt(tokenNumber);
  if (isNaN(token)) {
    return next(new AppError('Invalid token number', 400, 'INVALID_TOKEN'));
  }

  // Look for today's patient first
  const today = new Date();
  const startOfDay = new Date(today.setHours(0, 0, 0, 0));
  const endOfDay = new Date(today.setHours(23, 59, 59, 999));

  const patient = await Patient.findOne({
    tokenNumber: token,
    arrivalTime: { $gte: startOfDay, $lte: endOfDay }
  });

  if (!patient) {
    return next(new AppError(`Token #${token} not found in today's queue`, 404, 'TOKEN_NOT_FOUND'));
  }

  // Get queue position if waiting
  let queuePosition = 0;
  if (patient.status === 'waiting') {
    const waitingQueue = await Patient.getWaitingQueue();
    queuePosition = waitingQueue.findIndex(p => p.tokenNumber === token) + 1;
  }

  // Get currently serving patient
  const servingPatient = await Patient.findOne({ status: 'serving' });

  res.status(200).json({
    success: true,
    data: {
      patient,
      queuePosition,
      currentlyServing: servingPatient ? servingPatient.tokenNumber : null,
      status: patient.status,
      estimatedWait: patient.estimatedWait
    }
  });
});

// @desc    Get current queue status
// @route   GET /api/patients/queue-status
// @access  Public
export const getQueueStatus = catchAsync(async (req, res) => {
  const today = new Date();
  const startOfDay = new Date(today.setHours(0, 0, 0, 0));
  const endOfDay = new Date(today.setHours(23, 59, 59, 999));

  // Get counts
  const waitingCount = await Patient.countDocuments({
    status: 'waiting',
    arrivalTime: { $gte: startOfDay, $lte: endOfDay }
  });

  const servingPatient = await Patient.findOne({ 
    status: 'serving',
    arrivalTime: { $gte: startOfDay, $lte: endOfDay }
  });

  const completedCount = await Patient.countDocuments({
    status: 'completed',
    arrivalTime: { $gte: startOfDay, $lte: endOfDay }
  });

  const emergencyCount = await Patient.countDocuments({
    status: 'waiting',
    priority: 'emergency',
    arrivalTime: { $gte: startOfDay, $lte: endOfDay }
  });

  // Get estimated wait time for new patients
  const settings = await Settings.getCurrentSettings();
  const estimatedWaitForNew = waitingCount * settings.averageConsultationTime;

  res.status(200).json({
    success: true,
    data: {
      waiting: waitingCount,
      serving: servingPatient ? servingPatient.tokenNumber : null,
      completed: completedCount,
      emergencies: emergencyCount,
      estimatedWaitForNew,
      lastUpdated: new Date()
    }
  });
});

// @desc    Get waiting queue for display
// @route   GET /api/patients/waiting-room
// @access  Public
export const getWaitingRoom = catchAsync(async (req, res) => {
  const today = new Date();
  const startOfDay = new Date(today.setHours(0, 0, 0, 0));
  const endOfDay = new Date(today.setHours(23, 59, 59, 999));

  // Get waiting patients
  const waitingQueue = await Patient.find({
    status: 'waiting',
    arrivalTime: { $gte: startOfDay, $lte: endOfDay }
  }).select('tokenNumber priority estimatedWait');

  // Sort by priority and arrival time
  const priorityOrder = { 'emergency': 0, 'senior': 1, 'normal': 2 };
  waitingQueue.sort((a, b) => {
    const priorityDiff = priorityOrder[a.priority] - priorityOrder[b.priority];
    if (priorityDiff !== 0) return priorityDiff;
    return new Date(a.arrivalTime) - new Date(b.arrivalTime);
  });

  // Get currently serving patient
  const servingPatient = await Patient.findOne({ 
    status: 'serving',
    arrivalTime: { $gte: startOfDay, $lte: endOfDay }
  }).select('tokenNumber consultationStart');

  const settings = await Settings.getCurrentSettings();

  res.status(200).json({
    success: true,
    data: {
      currentToken: servingPatient ? servingPatient.tokenNumber : null,
      waitingQueue: waitingQueue.slice(0, 10), // Show next 10 patients
      totalWaiting: waitingQueue.length,
      averageWaitTime: settings.averageConsultationTime,
      lastUpdated: new Date()
    }
  });
});

// @desc    Update patient information
// @route   PUT /api/patients/:id
// @access  Private
export const updatePatient = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const { name, phone, priority } = req.body;

  const patient = await Patient.findById(id);
  if (!patient) {
    return next(new AppError('Patient not found', 404, 'PATIENT_NOT_FOUND'));
  }

  // Update allowed fields
  if (name !== undefined) patient.name = name;
  if (phone !== undefined) patient.phone = phone;
  if (priority !== undefined) patient.priority = priority;

  await patient.save();

  // If priority changed, update wait times
  if (priority !== undefined) {
    await updateAllWaitTimes();
    emitQueueUpdate();
  }

  res.status(200).json({
    success: true,
    message: 'Patient information updated successfully',
    data: {
      patient
    }
  });
});

// Helper function to update wait times for all waiting patients
async function updateAllWaitTimes() {
  const settings = await Settings.getCurrentSettings();
  const waitingQueue = await Patient.getWaitingQueue();

  // Calculate wait time for each patient based on their position
  const servingPatient = await Patient.findOne({ status: 'serving' });
  let currentRemaining = 0;

  if (servingPatient && servingPatient.consultationStart) {
    const elapsed = (Date.now() - servingPatient.consultationStart.getTime()) / (1000 * 60);
    currentRemaining = Math.max(0, settings.averageConsultationTime - elapsed);
  }

  for (let i = 0; i < waitingQueue.length; i++) {
    const patient = waitingQueue[i];
    const estimatedWait = Math.round(i * settings.averageConsultationTime + currentRemaining);
    
    await Patient.findByIdAndUpdate(patient._id, { 
      estimatedWait: Math.max(0, estimatedWait) 
    });
  }
}