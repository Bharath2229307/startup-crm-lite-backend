import Lead from '../models/Lead.js';
import { successResponse, errorResponse, paginatedResponse } from '../utils/apiResponse.js';

/**
 * Helper to conditionally log in development mode
 */
const logDev = (message, data = '') => {
  if (process.env.NODE_ENV === 'development') {
    console.log(`[LeadController] ${message}`, data);
  }
};

/**
 * Fetch a paginated list of leads isolated to the current user
 * Inputs: query params (status, search, source, dateFrom, dateTo, page, limit, sortBy, sortOrder)
 * Outputs: paginatedResponse containing leads array and metadata
 */
export const getLeads = async (req, res, next) => {
  try {
    const { 
      status, 
      search, 
      source,
      dateFrom,
      dateTo,
      page = 1, 
      limit = 20, 
      sortBy = 'createdAt', 
      sortOrder = 'desc' 
    } = req.query;

    logDev('Fetching leads with params:', req.query);

    // Build filter object: always enforce owner isolation
    const filter = { owner: req.user._id };

    // Apply exact match filters if provided
    if (status && status !== 'All') filter.status = status;
    if (source && source !== 'All') filter.source = source;

    // Apply date range filters
    if (dateFrom || dateTo) {
      filter.createdAt = {};
      if (dateFrom) filter.createdAt.$gte = new Date(dateFrom);
      if (dateTo) filter.createdAt.$lte = new Date(dateTo);
    }

    // Apply search filter using a case-insensitive regex
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { company: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    // Pagination & sorting mathematics
    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;
    const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

    // Run query and count simultaneously for performance
    const [leads, total] = await Promise.all([
      Lead.find(filter).sort(sort).skip(skip).limit(limitNum),
      Lead.countDocuments(filter)
    ]);

    logDev(`Found ${leads.length} leads out of ${total} total`);

    return paginatedResponse(res, leads, total, pageNum, limitNum);
  } catch (error) {
    next(error);
  }
};

/**
 * Search leads for quick autocomplete
 * Inputs: req.query.q (search term), req.query.limit
 * Outputs: Minimal lead objects
 */
export const getLeadSearch = async (req, res, next) => {
  try {
    const { q, limit = 5 } = req.query;
    if (!q) {
      return successResponse(res, []);
    }

    const limitNum = parseInt(limit, 10);

    const leads = await Lead.find({
      owner: req.user._id,
      $or: [
        { name: { $regex: q, $options: 'i' } },
        { company: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } }
      ]
    })
      .select('_id name company email status')
      .limit(limitNum);

    return successResponse(res, leads);
  } catch (error) {
    next(error);
  }
};

/**
 * Create a brand new lead under the current user's ownership
 * Inputs: Lead payload fields from req.body
 * Outputs: 201 response with the inserted document
 * Side Effects: Inserts a document into MongoDB
 */
export const createLead = async (req, res, next) => {
  try {
    const body = req.body;
    
    logDev('Creating new lead for user:', req.user._id);

    // Spread the body payload but definitively set the owner
    const newLead = await Lead.create({
      ...body,
      owner: req.user._id
    });

    return res.status(201).json({
      success: true,
      message: 'Lead created successfully',
      data: newLead
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Retrieve a single lead by its ID
 * Inputs: req.params.id representing the ObjectID
 * Outputs: Complete lead document or a 404 response
 * Side Effects: Executes MongoDB findOne()
 */
export const getLeadById = async (req, res, next) => {
  try {
    logDev('Fetching lead by ID:', req.params.id);

    // Find strictly ensuring it belongs to the active user
    const lead = await Lead.findOne({ _id: req.params.id, owner: req.user._id });

    if (!lead) {
      return errorResponse(res, 'Lead not found', 404);
    }

    return successResponse(res, lead);
  } catch (error) {
    next(error);
  }
};

/**
 * Perform a full update on an existing lead
 * Inputs: req.params.id and lead payload from req.body
 * Outputs: The newly updated lead document
 * Side Effects: Updates an existing MongoDB document, triggers schema validations
 */
export const updateLead = async (req, res, next) => {
  try {
    logDev('Updating full lead by ID:', req.params.id);

    const updateData = { ...req.body };
    
    // Explicitly prevent any malicious attempt to change the owner
    delete updateData.owner; 

    // Find and update, ensuring owner matches
    const lead = await Lead.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      updateData,
      { new: true, runValidators: true }
    );

    if (!lead) {
      return errorResponse(res, 'Lead not found', 404);
    }

    return successResponse(res, lead, 'Lead updated successfully');
  } catch (error) {
    next(error);
  }
};

/**
 * Partially update a lead, specifically altering only its status
 * Inputs: req.params.id and req.body.status
 * Outputs: The newly updated lead document
 * Side Effects: Updates the status string in MongoDB
 */
export const updateLeadStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    logDev(`Updating lead ${req.params.id} status to:`, status);

    const lead = await Lead.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      { status },
      { new: true, runValidators: true }
    );

    if (!lead) {
      return errorResponse(res, 'Lead not found', 404);
    }

    return successResponse(res, lead, 'Lead status updated successfully');
  } catch (error) {
    next(error);
  }
};

/**
 * Completely delete a lead
 * Inputs: req.params.id
 * Outputs: 200 response with success message
 * Side Effects: Permanently deletes a MongoDB document
 */
export const deleteLead = async (req, res, next) => {
  try {
    logDev('Deleting lead by ID:', req.params.id);

    // Retrieve the document first to ensure isolation and trigger any pre-remove hooks if they existed
    const lead = await Lead.findOne({ _id: req.params.id, owner: req.user._id });

    if (!lead) {
      return errorResponse(res, 'Lead not found', 404);
    }

    await lead.deleteOne();

    return successResponse(res, null, 'Lead deleted successfully');
  } catch (error) {
    next(error);
  }
};

/**
 * Generate high-level KPI stats for the user dashboard
 * Inputs: None (inferred from req.user)
 * Outputs: Object containing totalLeads, wonLeads, lostLeads, conversionRate
 * Side Effects: Runs a MongoDB Aggregation Pipeline
 */
export const getLeadStats = async (req, res, next) => {
  try {
    const owner = req.user._id;
    logDev('Fetching dashboard lead stats for user:', owner);

    const now = new Date();
    // Start of current month
    const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    // Start of last month
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(startOfThisMonth.getTime() - 1);

    const [stats] = await Lead.aggregate([
      { $match: { owner } },
      {
        $facet: {
          totalStats: [
            { $group: { _id: null, totalLeads: { $sum: 1 } } }
          ],
          statusBreakdown: [
            { $group: { _id: '$status', count: { $sum: 1 } } }
          ],
          sourceBreakdown: [
            { $group: { _id: '$source', count: { $sum: 1 } } }
          ],
          thisMonthLeads: [
            { $match: { createdAt: { $gte: startOfThisMonth } } },
            { $count: 'count' }
          ],
          lastMonthLeads: [
            { $match: { createdAt: { $gte: startOfLastMonth, $lte: endOfLastMonth } } },
            { $count: 'count' }
          ]
        }
      }
    ]);

    const totalLeads = stats.totalStats[0]?.totalLeads || 0;
    
    const statusBreakdown = {};
    let wonLeads = 0;
    stats.statusBreakdown.forEach(s => {
      statusBreakdown[s._id] = s.count;
      if (s._id === 'Won') wonLeads = s.count;
    });

    const sourceBreakdown = {};
    stats.sourceBreakdown.forEach(s => {
      sourceBreakdown[s._id] = s.count;
    });

    const thisMonthLeads = stats.thisMonthLeads[0]?.count || 0;
    const lastMonthLeads = stats.lastMonthLeads[0]?.count || 0;

    const conversionRate = totalLeads > 0 
      ? parseFloat(((wonLeads / totalLeads) * 100).toFixed(1)) 
      : 0;

    let growthRate = 0;
    if (lastMonthLeads > 0) {
      growthRate = parseFloat((((thisMonthLeads - lastMonthLeads) / lastMonthLeads) * 100).toFixed(1));
    } else if (thisMonthLeads > 0) {
      growthRate = 100;
    }

    return successResponse(res, {
      totalLeads,
      statusBreakdown,
      conversionRate,
      sourceBreakdown,
      thisMonthLeads,
      lastMonthLeads,
      growthRate
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Generate historical monthly stats for the last 6 months for chart plotting
 * Inputs: None (inferred from req.user)
 * Outputs: Array of objects mapped by month: [{ month: 'Jan', total: 5, won: 2 }]
 * Side Effects: Runs a MongoDB Aggregation Pipeline with date thresholds
 */
export const getMonthlyStats = async (req, res, next) => {
  try {
    logDev('Fetching historical monthly stats for user:', req.user._id);

    const now = new Date();
    // 6 months ago (0-indexed, so -5 gives 6 months inclusive of current)
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const stats = await Lead.aggregate([
      { 
        $match: { 
          owner: req.user._id,
          createdAt: { $gte: sixMonthsAgo }
        } 
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' }
          },
          total: { $sum: 1 },
          won: { $sum: { $cond: [{ $eq: ['$status', 'Won'] }, 1, 0] } },
          lost: { $sum: { $cond: [{ $eq: ['$status', 'Lost'] }, 1, 0] } }
        }
      }
    ]);

    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const formattedStats = [];

    // Pre-fill the last 6 months to ensure zero-lead months are included and order is chronological
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = d.getFullYear();
      const month = d.getMonth() + 1; // 1-indexed for matching MongoDB
      const monthLabel = `${monthNames[d.getMonth()]} ${year}`;

      const stat = stats.find(s => s._id.year === year && s._id.month === month);
      
      const total = stat ? stat.total : 0;
      const won = stat ? stat.won : 0;
      const lost = stat ? stat.lost : 0;
      const conversionRate = total > 0 ? parseFloat(((won / total) * 100).toFixed(1)) : 0;

      formattedStats.push({
        month: monthLabel,
        total,
        won,
        lost,
        conversionRate
      });
    }

    return successResponse(res, formattedStats);
  } catch (error) {
    next(error);
  }
};
