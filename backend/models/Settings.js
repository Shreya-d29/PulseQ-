/**
 * ============================================================
 * Settings Model - System Configuration and Preferences
 * Handles clinic-wide settings for queue management
 * ============================================================
 */

import mongoose from 'mongoose';

const settingsSchema = new mongoose.Schema({
  // Clinic Information
  clinicName: {
    type: String,
    default: 'PulseQ Healthcare',
    maxlength: 100
  },
  
  clinicAddress: {
    type: String,
    maxlength: 200
  },
  
  clinicPhone: {
    type: String,
    maxlength: 20
  },
  
  // Queue Management Settings
  averageConsultationTime: {
    type: Number,
    default: 15,
    min: 5,
    max: 120
  },
  
  maxQueueSize: {
    type: Number,
    default: 100,
    min: 10,
    max: 500
  },
  
  // Voice and Language Settings
  voiceEnabled: {
    type: Boolean,
    default: true
  },
  
  defaultLanguage: {
    type: String,
    enum: ['en', 'hi', 'mr'],
    default: 'en'
  },
  
  // Display Settings
  displayRefreshInterval: {
    type: Number,
    default: 5000, // milliseconds
    min: 1000,
    max: 30000
  },
  
  showPatientNames: {
    type: Boolean,
    default: true
  },
  
  showEstimatedTime: {
    type: Boolean,
    default: true
  },
  
  // OCR Settings
  ocrEnabled: {
    type: Boolean,
    default: true
  },
  
  ocrConfidenceThreshold: {
    type: Number,
    default: 60,
    min: 30,
    max: 95
  },
  
  // Operating Hours
  operatingHours: {
    monday: { 
      start: { type: String, default: '09:00' }, 
      end: { type: String, default: '17:00' }, 
      closed: { type: Boolean, default: false }
    },
    tuesday: { 
      start: { type: String, default: '09:00' }, 
      end: { type: String, default: '17:00' }, 
      closed: { type: Boolean, default: false }
    },
    wednesday: { 
      start: { type: String, default: '09:00' }, 
      end: { type: String, default: '17:00' }, 
      closed: { type: Boolean, default: false }
    },
    thursday: { 
      start: { type: String, default: '09:00' }, 
      end: { type: String, default: '17:00' }, 
      closed: { type: Boolean, default: false }
    },
    friday: { 
      start: { type: String, default: '09:00' }, 
      end: { type: String, default: '17:00' }, 
      closed: { type: Boolean, default: false }
    },
    saturday: { 
      start: { type: String, default: '09:00' }, 
      end: { type: String, default: '13:00' }, 
      closed: { type: Boolean, default: false }
    },
    sunday: { 
      start: { type: String, default: '10:00' }, 
      end: { type: String, default: '12:00' }, 
      closed: { type: Boolean, default: true }
    }
  },
  
  // Notification Settings
  notifications: {
    emailEnabled: { type: Boolean, default: false },
    smsEnabled: { type: Boolean, default: false },
    soundEnabled: { type: Boolean, default: true }
  },
  
  // Analytics Settings
  analyticsRetention: {
    type: Number,
    default: 90, // days
    min: 30,
    max: 365
  },
  
  // Theme and UI Settings
  theme: {
    primaryColor: { type: String, default: '#6366F1' },
    secondaryColor: { type: String, default: '#22D3EE' },
    darkMode: { type: Boolean, default: false }
  }
}, {
  timestamps: true
});

// Static method to get current settings (singleton pattern)
settingsSchema.statics.getCurrentSettings = async function() {
  let settings = await this.findOne();
  if (!settings) {
    // Create default settings if none exist
    settings = await this.create({});
  }
  return settings;
};

// Static method to update settings
settingsSchema.statics.updateSettings = async function(updates) {
  const settings = await this.getCurrentSettings();
  Object.assign(settings, updates);
  return settings.save();
};

// Method to check if clinic is currently open
settingsSchema.methods.isClinicOpen = function() {
  const now = new Date();
  const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const today = dayNames[now.getDay()];
  const currentTime = now.toTimeString().slice(0, 5); // HH:MM format
  
  const todayHours = this.operatingHours[today];
  
  if (todayHours.closed) return false;
  
  return currentTime >= todayHours.start && currentTime <= todayHours.end;
};

// Method to get next opening time
settingsSchema.methods.getNextOpeningTime = function() {
  const now = new Date();
  const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  
  // Check today first
  const today = dayNames[now.getDay()];
  const currentTime = now.toTimeString().slice(0, 5);
  const todayHours = this.operatingHours[today];
  
  if (!todayHours.closed && currentTime < todayHours.start) {
    return `Today at ${todayHours.start}`;
  }
  
  // Check next 7 days
  for (let i = 1; i <= 7; i++) {
    const checkDate = new Date(now.getTime() + i * 24 * 60 * 60 * 1000);
    const checkDay = dayNames[checkDate.getDay()];
    const dayHours = this.operatingHours[checkDay];
    
    if (!dayHours.closed) {
      const dayName = checkDate.toLocaleDateString('en-US', { weekday: 'long' });
      return `${dayName} at ${dayHours.start}`;
    }
  }
  
  return 'Check operating hours';
};

const Settings = mongoose.model('Settings', settingsSchema);

export default Settings;