import mongoose from 'mongoose';

/**
 * Lead Schema definition
 */
export const leadSchema = new mongoose.Schema({
  /**
   * The lead's full name or contact person's name
   */
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    minLength: [2, 'Name must be at least 2 characters long'],
    maxLength: [100, 'Name cannot exceed 100 characters']
  },
  /**
   * The name of the company the lead represents
   */
  company: {
    type: String,
    required: [true, 'Company name is required'],
    trim: true
  },
  /**
   * The lead's contact email address
   */
  email: {
    type: String,
    required: [true, 'Email is required'],
    trim: true,
    match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Email must be a valid email address']
  },
  /**
   * The lead's contact phone number
   */
  phone: {
    type: String,
    trim: true
  },
  /**
   * The current status of the lead in the sales pipeline
   */
  status: {
    type: String,
    enum: {
      values: ['New', 'Contacted', 'Meeting Scheduled', 'Proposal Sent', 'Won', 'Lost'],
      message: '{VALUE} is not a valid status'
    },
    default: 'New'
  },
  /**
   * The source where this lead originated from
   */
  source: {
    type: String,
    enum: {
      values: ['Website', 'Referral', 'LinkedIn', 'Cold Call', 'Email Campaign', 'Other'],
      message: '{VALUE} is not a valid source'
    },
    default: 'Website'
  },
  /**
   * Additional notes or details about the lead
   */
  notes: {
    type: String,
    maxLength: [1000, 'Notes cannot exceed 1000 characters']
  },
  /**
   * The user (sales rep) who owns or is assigned to this lead
   */
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Lead must have an owner']
  }
}, {
  timestamps: true,
  // Enable virtuals in JSON and Object output
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual field for age in days
leadSchema.virtual('age').get(function () {
  if (!this.createdAt) return 0;
  const now = new Date();
  const diffTime = Math.abs(now - this.createdAt);
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24)); 
  return diffDays;
});

// Indexes for fast lookups and queries
leadSchema.index({ owner: 1, status: 1 });
leadSchema.index({ email: 1 });
leadSchema.index({ owner: 1, createdAt: -1 });
leadSchema.index({ owner: 1, source: 1 });

/**
 * Lead Model
 */
const Lead = mongoose.model('Lead', leadSchema);
export default Lead;
