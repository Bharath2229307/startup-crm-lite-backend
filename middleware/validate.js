import { validationResult } from 'express-validator';

/**
 * Middleware to run express-validator checks and collect errors.
 */
export const validate = (validations) => {
  return async (req, res, next) => {
    // Run all provided validations
    await Promise.all(validations.map((validation) => validation.run(req)));

    const errors = validationResult(req);
    
    // If no errors: calls next()
    if (errors.isEmpty()) {
      return next();
    }

    // If errors exist: return 400 with { success: false, errors: [{ field, message }] }
    const extractedErrors = errors.array().map((err) => ({
      field: err.path || err.param, // Fallback for different express-validator versions
      message: err.msg
    }));

    return res.status(400).json({
      success: false,
      errors: extractedErrors
    });
  };
};
