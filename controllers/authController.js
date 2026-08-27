import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { successResponse, errorResponse } from '../utils/apiResponse.js';

/**
 * Helper function (not a route handler)
 * Generates and returns a signed JWT.
 */
const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
};

/**
 * Register a new user
 */
export const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    // Check if email already exists
    const userExists = await User.findOne({ email });
    if (userExists) {
      return errorResponse(res, 'Email already exists', 409);
    }

    // Create new User document
    const user = await User.create({
      name,
      email,
      password
    });

    // Generate JWT
    const token = generateToken(user._id);

    // Return 201 with token and user (password is stripped by the schema's toJSON)
    return res.status(201).json({
      success: true,
      token,
      data: user
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Login user
 */
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Find user by email (include password: User.findOne({ email }).select('+password'))
    const user = await User.findOne({ email }).select('+password');

    // If not found or password wrong: 401 "Invalid credentials"
    if (!user || !(await user.comparePassword(password))) {
      return errorResponse(res, 'Invalid credentials', 401);
    }

    // If user.isActive is false: 403 "Account is deactivated"
    if (user.isActive === false) {
      return errorResponse(res, 'Account is deactivated', 403);
    }

    // Generate JWT
    const token = generateToken(user._id);

    // Return 200 with token and user (password stripped by toJSON)
    return res.status(200).json({
      success: true,
      token,
      data: user
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get current user profile
 */
export const getProfile = async (req, res, next) => {
  try {
    // Return req.user (already attached by protect middleware)
    return successResponse(res, req.user);
  } catch (error) {
    next(error);
  }
};

/**
 * Update user profile (name or password)
 */
export const updateProfile = async (req, res, next) => {
  try {
    const { name, oldPassword, newPassword } = req.body;
    
    // Find user to update. Select password in case they are updating it.
    const user = await User.findById(req.user._id).select('+password');

    // Allow updating name only (email changes need verification flow)
    if (name) {
      user.name = name;
    }

    // If new password provided: validate old password first, then update
    if (newPassword) {
      if (!oldPassword) {
        return errorResponse(res, 'Please provide your old password to set a new one', 400);
      }
      
      const isMatch = await user.comparePassword(oldPassword);
      if (!isMatch) {
        return errorResponse(res, 'Incorrect old password', 401);
      }
      
      // Update password (pre-save middleware will handle the bcrypt hashing)
      user.password = newPassword;
    }

    // Save and return updated user
    await user.save();
    
    return successResponse(res, user, 'Profile updated successfully');
  } catch (error) {
    next(error);
  }
};
