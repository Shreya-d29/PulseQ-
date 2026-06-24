/**
 * ============================================================
 * Authentication Routes - User Login and Management
 * Handles authentication, user CRUD, and authorization
 * ============================================================
 */

import express from 'express';
import {
  login,
  getMe,
  updateProfile,
  changePassword,
  verifyToken,
  logout,
  getUsers,
  createUser,
  updateUser,
  deleteUser
} from '../controllers/authController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateLogin, validateUser, validateObjectId } from '../middleware/validation.js';

const router = express.Router();

// Public routes
router.post('/login', validateLogin, login);

// Protected routes - require authentication
router.use(authenticate); // All routes below require authentication

// User profile routes
router.get('/me', getMe);
router.post('/verify', verifyToken);
router.post('/logout', logout);
router.put('/profile', updateProfile);
router.put('/password', changePassword);

// Admin routes - require admin role
router.get('/users', authorize('admin'), getUsers);
router.post('/users', authorize('admin'), validateUser, createUser);
router.put('/users/:id', authorize('admin'), validateObjectId(), updateUser);
router.delete('/users/:id', authorize('admin'), validateObjectId(), deleteUser);

export default router;