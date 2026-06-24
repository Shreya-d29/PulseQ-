/**
 * ============================================================
 * User Model - Authentication and Authorization
 * Handles receptionist and doctor login credentials
 * ============================================================
 */

import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 3,
    maxlength: 30,
    index: true
  },
  
  password: {
    type: String,
    required: true,
    minlength: 6,
    maxlength: 128
  },
  
  role: {
    type: String,
    enum: ['receptionist', 'doctor', 'admin'],
    default: 'receptionist',
    index: true
  },
  
  // Profile information
  fullName: {
    type: String,
    trim: true,
    maxlength: 100
  },
  
  email: {
    type: String,
    trim: true,
    lowercase: true,
    maxlength: 100
  },
  
  // Settings and preferences
  isActive: {
    type: Boolean,
    default: true,
    index: true
  },
  
  lastLogin: {
    type: Date,
    index: true
  },
  
  // Permissions for different modules
  permissions: {
    manageQueue: { type: Boolean, default: true },
    viewAnalytics: { type: Boolean, default: true },
    manageUsers: { type: Boolean, default: false },
    systemSettings: { type: Boolean, default: false }
  }
}, {
  timestamps: true
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  // Only hash the password if it has been modified (or is new)
  if (!this.isModified('password')) return next();
  
  try {
    // Hash password with cost of 12
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Instance method to check password
userSchema.methods.comparePassword = async function(candidatePassword) {
  try {
    return await bcrypt.compare(candidatePassword, this.password);
  } catch (error) {
    throw new Error('Password comparison failed');
  }
};

// Instance method to update last login
userSchema.methods.updateLastLogin = async function() {
  this.lastLogin = new Date();
  return this.save();
};

// Static method to find active user by username
userSchema.statics.findActiveUser = function(username) {
  return this.findOne({ 
    username: username.toLowerCase(), 
    isActive: true 
  });
};

// Remove password from JSON output
userSchema.methods.toJSON = function() {
  const user = this.toObject();
  delete user.password;
  delete user.__v;
  return user;
};

const User = mongoose.model('User', userSchema);

export default User;