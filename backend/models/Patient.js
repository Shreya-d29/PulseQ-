/**
 * ============================================================
 * Patient Model - MongoDB Schema for Patient Queue Management
 * Handles token generation, priority queue, consultation tracking
 * ============================================================
 */

import mongoose from 'mongoose';

const patientSchema = new mongoose.Schema({
  // Unique token number for the patient
  tokenNumber: {
    type: Number,
    required: true,
    unique: true,
    index: true
  },
  
  // Patient information
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  
  phone: {
    type: String,
    trim: true,
    maxlength: 15,
    default: ''
  },
  
  // Priority level for queue sorting
  priority: {
    type: String,
    enum: ['normal', 'senior', 'emergency'],
    default: 'normal',
    index: true
  },
  
  // Current status in the queue
  status: {
    type: String,
    enum: ['waiting', 'serving', 'completed'],
    default: 'waiting',
    index: true
  },
  
  // Timestamp tracking
  arrivalTime: {
    type: Date,
    default: Date.now,
    index: true
  },
  
  consultationStart: {
    type: Date,
    index: true
  },
  
  consultationEnd: {
    type: Date,
    index: true
  },
  
  // AI-predicted estimated waiting time (in minutes)
  estimatedWait: {
    type: Number,
    default: 0,
    min: 0
  },
  
  // OCR metadata (if added via image scan)
  ocrMetadata: {
    confidence: Number,
    rawText: String,
    imageProcessed: {
      type: Boolean,
      default: false
    }
  }
}, {
  timestamps: true,
  // Add indexes for common queries
  indexes: [
    { tokenNumber: 1 },
    { status: 1, priority: 1, arrivalTime: 1 },
    { arrivalTime: -1 },
    { createdAt: -1 }
  ]
});

// Virtual for consultation duration
patientSchema.virtual('consultationDuration').get(function() {
  if (this.consultationStart && this.consultationEnd) {
    return Math.round((this.consultationEnd - this.consultationStart) / (1000 * 60)); // minutes
  }
  return null;
});

// Virtual for total waiting time
patientSchema.virtual('totalWaitTime').get(function() {
  const endTime = this.consultationStart || new Date();
  return Math.round((endTime - this.arrivalTime) / (1000 * 60)); // minutes
});

// Static method to get next token number
patientSchema.statics.getNextTokenNumber = async function() {
  // Get the highest token number for today
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  
  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);
  
  const lastPatient = await this.findOne({
    arrivalTime: { $gte: startOfDay, $lte: endOfDay }
  }).sort({ tokenNumber: -1 });
  
  return lastPatient ? lastPatient.tokenNumber + 1 : 1;
};

// Static method to get sorted waiting queue
patientSchema.statics.getWaitingQueue = async function() {
  // Priority weights: emergency = 0, senior = 1, normal = 2
  const priorityOrder = { 'emergency': 0, 'senior': 1, 'normal': 2 };
  
  const patients = await this.find({ status: 'waiting' })
    .sort({ arrivalTime: 1 }); // First get by arrival time
  
  // Sort by priority first, then by arrival time
  return patients.sort((a, b) => {
    const priorityDiff = priorityOrder[a.priority] - priorityOrder[b.priority];
    if (priorityDiff !== 0) return priorityDiff;
    return new Date(a.arrivalTime) - new Date(b.arrivalTime);
  });
};

// Static method to calculate estimated wait time
patientSchema.statics.calculateEstimatedWait = async function(patientId, avgConsultationTime = 15) {
  const patient = await this.findById(patientId);
  if (!patient || patient.status !== 'waiting') return 0;
  
  // Get queue position
  const waitingQueue = await this.getWaitingQueue();
  const position = waitingQueue.findIndex(p => p._id.toString() === patientId.toString());
  
  if (position === -1) return 0;
  
  // Get actual average consultation time from recent completions
  const recentCompletions = await this.find({
    status: 'completed',
    consultationStart: { $exists: true },
    consultationEnd: { $exists: true },
    consultationEnd: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } // Last 24 hours
  }).limit(20);
  
  if (recentCompletions.length > 0) {
    const totalDuration = recentCompletions.reduce((sum, p) => {
      const duration = (p.consultationEnd - p.consultationStart) / (1000 * 60);
      return sum + (duration > 0 && duration < 120 ? duration : avgConsultationTime);
    }, 0);
    avgConsultationTime = totalDuration / recentCompletions.length;
  }
  
  // Check if someone is currently being served
  const currentlyServing = await this.findOne({ status: 'serving' });
  let currentRemaining = 0;
  
  if (currentlyServing && currentlyServing.consultationStart) {
    const elapsed = (Date.now() - currentlyServing.consultationStart.getTime()) / (1000 * 60);
    currentRemaining = Math.max(0, avgConsultationTime - elapsed);
  }
  
  // Calculate estimated wait: position in queue * avg time + current remaining
  const estimatedWait = Math.round(position * avgConsultationTime + currentRemaining);
  return Math.max(0, estimatedWait);
};

// Pre-save middleware to calculate estimated wait
patientSchema.pre('save', async function(next) {
  if (this.isNew && this.status === 'waiting') {
    // Calculate estimated wait time for new patients
    this.estimatedWait = await this.constructor.calculateEstimatedWait(this._id);
  }
  next();
});

// Pre-save middleware to handle status changes
patientSchema.pre('save', function(next) {
  if (this.isModified('status')) {
    if (this.status === 'serving' && !this.consultationStart) {
      this.consultationStart = new Date();
    } else if (this.status === 'completed' && !this.consultationEnd) {
      this.consultationEnd = new Date();
    }
  }
  next();
});

// Ensure virtuals are included in JSON output
patientSchema.set('toJSON', { virtuals: true });
patientSchema.set('toObject', { virtuals: true });

const Patient = mongoose.model('Patient', patientSchema);

export default Patient;