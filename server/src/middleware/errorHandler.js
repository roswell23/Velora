/**
 * Global Error Handling Middleware
 */
export function errorHandler(err, _req, res, _next) {
  const statusCode = err.statusCode || err.status || 500;
  const isPayloadTooLarge = err.type === "entity.too.large";
  const message = isPayloadTooLarge ? "Request body is too large." : err.message || "Internal Server Error";
  const code = isPayloadTooLarge ? "PAYLOAD_TOO_LARGE" : err.code || "INTERNAL_ERROR";

  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
    },
  });
}
