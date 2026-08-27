import express from 'express';
import { body } from 'express-validator';
import { validate } from '../middleware/validate.js';
import { protect } from '../middleware/auth.js';
import {
  register,
  login,
  getProfile,
  updateProfile
} from '../controllers/authController.js';

const router = express.Router();

// Define validation rules for register
const registerValidation = [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ min: 2, max: 50 }).withMessage('Name must be between 2 and 50 characters'),
  body('email').trim().notEmpty().withMessage('Email is required').isEmail().withMessage('Must be a valid email format').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required').isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
];

// Define validation rules for login
const loginValidation = [
  body('email').trim().notEmpty().withMessage('Email is required').isEmail().withMessage('Must be a valid email format').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required')
];

// Optional validation for updating profile
const updateProfileValidation = [
  body('name').optional().trim().isLength({ min: 2, max: 50 }).withMessage('Name must be between 2 and 50 characters'),
  body('newPassword').optional().isLength({ min: 6 }).withMessage('New password must be at least 6 characters')
];

// Note: For production environments, express-rate-limit should be added to the auth routes 
// to mitigate brute force login attempts (e.g., router.post('/login', loginLimiter, ...))

// Wire up the routes
router.post('/register', validate(registerValidation), register);
router.post('/login', validate(loginValidation), login);

// Protected routes (require valid JWT)
router.get('/profile', protect, getProfile);
router.put('/profile', protect, validate(updateProfileValidation), updateProfile);

export default router;
