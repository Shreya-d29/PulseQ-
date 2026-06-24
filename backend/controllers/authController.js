/**
 * ============================================================
 * Authentication Controller - User Login and JWT Management
 * Handles user authentication and session management
 * ============================================================
 */

import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { AppError, catchAsync } from '../middleware/errorHandler.js';

// Generate JWT token
const generateToken = (userId) => {
  return jwt.sign(
    { id: userId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

// Send response with token
const sendTokenResponse = (user, statusCode, res, message = 'Success') => {
  const token = generateToken(user._id);
  
  // Remove password from output
  user.password = undefined;
  
  res.status(statusCode).json({
    success: true,
    message,
    data: {
      user,
      token
    }
  });
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
export const login = catchAsync(async (req, res, next) => {
  const { username, password } = req.body;

  // Find user and include password for comparison
  const user = await User.findOne({ 
    username: username.toLowerCase(),
    isActive: true 
  }).select('+password');

  // Check if user exists and password matches
  if (!user || !(await user.comparePassword(password))) {
    return next(new AppError('Invalid username or password', 401, 'INVALID_CREDENTIALS'));
  }

  // Update last login
  await user.updateLastLogin();

  // Send token response
  sendTokenResponse(user, 200, res, 'Login successful');
});

// @desc    Get current user profile
// @route   GET /api/auth/me
// @access  Private
export const getMe = catchAsync(async (req, res) => {
  const user = await User.findById(req.user.id);

  res.status(200).json({
    success: true,
    data: {
      user
    }
  });
});

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Private
export const updateProfile = catchAsync(async (req, res, next) => {
  const { fullName, email } = req.body;
  
  const user = await User.findById(req.user.id);
  if (!user) {
    return next(new AppError('User not found', 404, 'USER_NOT_FOUND'));
  }

  // Update allowed fields
  if (fullName !== undefined) user.fullName = fullName;
  if (email !== undefined) user.email = email;

  await user.save();

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    data: {
      user
    }
  });
});

// @desc    Change password
// @route   PUT /api/auth/password
// @access  Private
export const changePassword = catchAsync(async (req, res, next) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return next(new AppError('Current password and new password are required', 400, 'MISSING_PASSWORDS'));
  }

  if (newPassword.length < 6) {
    return next(new AppError('New password must be at least 6 characters', 400, 'PASSWORD_TOO_SHORT'));
  }

  // Get user with password
  const user = await User.findById(req.user.id).select('+password');

  // Check current password
  if (!(await user.comparePassword(currentPassword))) {
    return next(new AppError('Current password is incorrect', 400, 'INCORRECT_PASSWORD'));
  }

  // Update password
  user.password = newPassword;
  await user.save();

  res.status(200).json({
    success: true,
    message: 'Password changed successfully'
  });
});

// @desc    Verify token validity
// @route   POST /api/auth/verify
// @access  Private
export const verifyToken = catchAsync(async (req, res) => {
  // If we reach here, the token is valid (middleware already verified)
  res.status(200).json({
    success: true,
    message: 'Token is valid',
    data: {
      user: req.user
    }
  });
});

// @desc    Logout user (optional - mainly for client-side token removal)
// @route   POST /api/auth/logout
// @access  Private
export const logout = catchAsync(async (req, res) => {
  // In JWT implementation, logout is primarily handled client-side
  // by removing the token. We can optionally log this event.
  
  res.status(200).json({
    success: true,
    message: 'Logged out successfully'
  });
});

// @desc    Get all users (admin only)
// @route   GET /api/auth/users
// @access  Private (Admin)
export const getUsers = catchAsync(async (req, res) => {
  const { page = 1, limit = 10, role, isActive } = req.query;
  
  // Build filter
  const filter = {};
  if (role) filter.role = role;
  if (isActive !== undefined) filter.isActive = isActive === 'true';

  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort: { createdAt: -1 }
  };

  const users = await User.find(filter)
    .select('-password')
    .sort(options.sort)
    .limit(options.limit * 1)
    .skip((options.page - 1) * options.limit);

  const total = await User.countDocuments(filter);

  res.status(200).json({
    success: true,
    data: {
      users,
      pagination: {
        current: options.page,
        pages: Math.ceil(total / options.limit),
        total
      }
    }
  });
});

// @desc    Create new user (admin only)
// @route   POST /api/auth/users
// @access  Private (Admin)
export const createUser = catchAsync(async (req, res, next) => {
  const { username, password, email, fullName, role, permissions } = req.body;

  // Check if username already exists
  const existingUser = await User.findOne({ username: username.toLowerCase() });
  if (existingUser) {
    return next(new AppError('Username already exists', 400, 'USERNAME_EXISTS'));
  }

  // Create user
  const user = await User.create({
    username: username.toLowerCase(),
    password,
    email,
    fullName,
    role: role || 'receptionist',
    permissions: permissions || {}
  });

  res.status(201).json({
    success: true,
    message: 'User created successfully',
    data: {
      user
    }
  });
});

// @desc    Update user (admin only)
// @route   PUT /api/auth/users/:id
// @access  Private (Admin)
export const updateUser = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const { fullName, email, role, permissions, isActive } = req.body;

  const user = await User.findById(id);
  if (!user) {
    return next(new AppError('User not found', 404, 'USER_NOT_FOUND'));
  }

  // Update fields
  if (fullName !== undefined) user.fullName = fullName;
  if (email !== undefined) user.email = email;
  if (role !== undefined) user.role = role;
  if (permissions !== undefined) user.permissions = { ...user.permissions, ...permissions };
  if (isActive !== undefined) user.isActive = isActive;

  await user.save();

  res.status(200).json({
    success: true,
    message: 'User updated successfully',
    data: {
      user
    }
  });
});

// @desc    Delete user (admin only)
// @route   DELETE /api/auth/users/:id
// @access  Private (Admin)
export const deleteUser = catchAsync(async (req, res, next) => {
  const { id } = req.params;

  const user = await User.findById(id);
  if (!user) {
    return next(new AppError('User not found', 404, 'USER_NOT_FOUND'));
  }

  // Don't allow deleting the last admin
  if (user.role === 'admin') {
    const adminCount = await User.countDocuments({ role: 'admin', isActive: true });
    if (adminCount <= 1) {
      return next(new AppError('Cannot delete the last admin user', 400, 'LAST_ADMIN'));
    }
  }

  await User.findByIdAndDelete(id);

  res.status(200).json({
    success: true,
    message: 'User deleted successfully'
  });
});