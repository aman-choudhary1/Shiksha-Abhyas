const ApiResponse = require('../utils/apiResponse');

function errorHandler(err, req, res, next) {
  const status  = err.statusCode || err.status || 500;
  const message = err.message    || 'Internal server error';

  if (status >= 500) {
    console.error(`[ERROR] ${req.method} ${req.path}:`, err.stack || err.message);
  }

  // A client error may carry a machine-readable code (e.g. APPROVAL_PENDING) for the UI
  if (status < 500 && typeof err.code === 'string' && /^[A-Z_]+$/.test(err.code)) {
    return res.status(status).json({ success: false, message, code: err.code });
  }
  return ApiResponse.error(res, message, status, err.errors || null);
}

function notFoundHandler(req, res) {
  return ApiResponse.notFound(res, `Route not found: ${req.method} ${req.originalUrl}`);
}

module.exports = { errorHandler, notFoundHandler };
