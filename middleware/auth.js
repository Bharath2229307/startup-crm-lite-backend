import jwt from 'jsonwebtoken';
import User from '../models/User.js';

/**
 * Protect middleware: Verifies JWT and attaches the user to the request.
 */
export const protect = async (req, res, next) => {
  try {
    let token;

    // Extracts JWT from Authorization header: 'Bearer <token>'
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer')
    ) {
      token = req.headers.authorization.split(' ')[1];
    }

    // If token missing: 401
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided, access denied'
      });
    }

    try {
      // Verifies token with jwt.verify
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Finds the user in database
      const user = await User.findById(decoded.id).select('-password');

      // If user not found: 401
      if (!user) {
        return res.status(401).json({
          success: false,
          message: 'User belonging to this token no longer exists'
        });
      }

      // Attaches user to req.user
      req.user = user;
      next();
    } catch (error) {
      // If token expired: 401
      if (error.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          message: 'Token has expired, please login again'
        });
      }
      // If token invalid: 401
      return res.status(401).json({
        success: false,
        message: 'Token is invalid'
      });
    }
  } catch (error) {
    next(error);
  }
};
