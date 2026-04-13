const { APIError } = require("openai");

function errorMiddleware(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err.statusCode) {
    return res.status(err.statusCode).json({ error: err.message });
  }


  if (err.name === "ValidationError") {
    return res.status(400).json({ error: err.message });
  }

  if (err.name === "CastError") {
    return res.status(400).json({ error: "Invalid identifier" });
  }

  if (err instanceof APIError) {
    const status = err.status >= 400 && err.status < 600 ? err.status : 502;
    let msg = err.message;
    if (status === 404) msg = "Invalid API Endpoint or Model Name (404 Not Found).";
    if (status === 403) msg = "API Key error: Your key is invalid or leaked (403 Forbidden).";
    if (status === 401) msg = "Invalid API Key (401 Unauthorized).";
    return res.status(status).json({
      error: status === 502 ? "Upstream model request failed" : msg,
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
