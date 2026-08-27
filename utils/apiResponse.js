/**
 * Sends a consistent success JSON response.
 * 
 * @param {Object} res - Express response object
 * @param {any} data - The payload to return
 * @param {String} message - A descriptive success message
 * @param {Number} statusCode - HTTP status code (default: 200)
 */
export const successResponse = (res, data, message, statusCode = 200) => {
  return res.status(statusCode).json({
    success: true,
    message,
    data
  });
};

/**
 * Sends a consistent error JSON response.
 * 
 * @param {Object} res - Express response object
 * @param {String} message - A descriptive error message
 * @param {Number} statusCode - HTTP status code (default: 500)
 * @param {any} errors - Detailed errors object/array (default: null)
 */
export const errorResponse = (res, message, statusCode = 500, errors = null) => {
  return res.status(statusCode).json({
    success: false,
    message,
    errors
  });
};

/**
 * Sends a consistent paginated JSON response.
 * 
 * @param {Object} res - Express response object
 * @param {Array} data - Array of paginated data items
 * @param {Number} total - Total number of items across all pages
 * @param {Number} page - Current page number
 * @param {Number} limit - Items per page limit
 */
export const paginatedResponse = (res, data, total, page, limit) => {
  const pages = Math.ceil(total / limit);
  return res.status(200).json({
    success: true,
    data,
    pagination: {
      total,
      page,
      limit,
      pages,
      hasNext: page < pages,
      hasPrev: page > 1
    }
  });
};
