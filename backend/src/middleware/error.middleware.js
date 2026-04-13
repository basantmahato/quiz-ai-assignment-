const { MulterError } = require("multer");
const { APIError } = require("openai");

function errorMiddleware(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err.statusCode) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  if (err instanceof MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ error: "File too large (max 10MB)" });
    }
    return res.status(400).json({ error: err.message });
  }

  if (err.name === "ValidationError") {
    return res.status(400).json({ error: err.message });
  }

  if (err.name === "CastError") {
    return res.status(400).json({ error: "Invalid identifier" });
  }

  if (err instanceof APIError) {
    const status = err.status >= 400 && err.status < 600 ? err.status : 502;
    return res.status(status).json({
      error: status === 502 ? "Upstream model request failed" : err.message,
    });
  }

  const msg = err.message || "Internal server error";
  const status = err.status || 500;
  if (status >= 500) {
    console.error(err);
  }
  return res.status(status).json({ error: status >= 500 ? "Internal server error" : msg });
}

module.exports = { errorMiddleware };
