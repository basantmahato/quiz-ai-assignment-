function loadEnv() {
  require("dotenv").config();
  const missing = [];
  if (!process.env.GEMINI_API_KEY) missing.push("GEMINI_API_KEY");
  if (!process.env.MONGODB_URI) missing.push("MONGODB_URI");
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }

  const port = Number(process.env.PORT) || 3000;
  return {
    geminiApiKey: process.env.GEMINI_API_KEY,
    mongodbUri: process.env.MONGODB_URI,
    port,
    // Gemini chat model via OpenAI-compatible endpoint
    geminiModel: process.env.GEMINI_MODEL || "gemini-2.0-flash",
    geminiBaseUrl: "https://generativelanguage.googleapis.com/v1beta/openai/",
  };
}

module.exports = { loadEnv };
