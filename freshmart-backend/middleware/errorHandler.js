// ============================================================
// middleware/errorHandler.js — Global error handling middleware
// ============================================================

/**
 * notFound
 * Catches requests to non-existent routes and creates a 404 error.
 */
const notFound = (req, res, next) => {
  const error = new Error(`❌ Route not found: ${req.method} ${req.originalUrl}`);
  error.status = 404;
  next(error);
};

/**
 * errorHandler
 * Central error handler — catches all errors thrown in controllers.
 * Always returns JSON (no HTML error pages).
 */
const errorHandler = (err, req, res, next) => {
  // Default to 500 if no status was set
  const statusCode = err.status || res.statusCode === 200 ? 500 : res.statusCode;

  // Log the error server-side
  console.error(`[ERROR] ${err.message}`);
  if (process.env.NODE_ENV === "development") {
    console.error(err.stack);
  }

  res.status(statusCode).json({
    success: false,
    message: err.message || "Internal server error",
    // Show stack trace only in development mode
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });
};

/**
 * requestLogger
 * Logs each incoming request with method, URL, and timestamp.
 * Useful for debugging during development.
 */
const requestLogger = (req, res, next) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.originalUrl}`);
  next();
};

module.exports = { notFound, errorHandler, requestLogger };
