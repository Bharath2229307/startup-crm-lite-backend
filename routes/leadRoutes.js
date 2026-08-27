import express from 'express';
import { body } from 'express-validator';
import { validate } from '../middleware/validate.js';
import { protect } from '../middleware/auth.js';
import {
  getLeads,
  createLead,
  getLeadById,
  updateLead,
  updateLeadStatus,
  deleteLead,
  getLeadStats,
  getMonthlyStats,
  getLeadSearch
} from '../controllers/leadController.js';

const router = express.Router();

// Apply protect middleware to ALL routes in this file
// Every route below this line requires a valid JWT token
router.use(protect);

// Valid enums based on the Lead schema
const validStatuses = ['New', 'Contacted', 'Meeting Scheduled', 'Proposal Sent', 'Won', 'Lost'];
const validSources = ['Website', 'Referral', 'LinkedIn', 'Cold Call', 'Email Campaign', 'Other'];

// Validation rules for creating/updating an entire lead
const leadValidation = [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
  body('company').trim().notEmpty().withMessage('Company is required'),
  body('email').trim().notEmpty().withMessage('Email is required').isEmail().withMessage('Must be a valid email format').normalizeEmail(),
  body('status').optional().isIn(validStatuses).withMessage(`Status must be one of: ${validStatuses.join(', ')}`),
  body('source').optional().isIn(validSources).withMessage(`Source must be one of: ${validSources.join(', ')}`)
];

// Validation rule for updating just the status
const statusValidation = [
  body('status').notEmpty().withMessage('Status is required').isIn(validStatuses).withMessage(`Status must be one of: ${validStatuses.join(', ')}`)
];

// =======================================
// ROUTES
// =======================================

// Note: Specific non-ID routes (/stats, /monthly-stats) MUST come before the /:id routes 
// otherwise Express will interpret "stats" as an ID param

router.get('/', getLeads);
router.post('/', validate(leadValidation), createLead);

router.get('/stats', getLeadStats);
router.get('/monthly-stats', getMonthlyStats);
router.get('/search', getLeadSearch);

router.get('/:id', getLeadById);
router.put('/:id', validate(leadValidation), updateLead);
router.patch('/:id/status', validate(statusValidation), updateLeadStatus);
router.delete('/:id', deleteLead);

export default router;
