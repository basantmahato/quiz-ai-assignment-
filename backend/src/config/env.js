function loadEnv() {
  require("dotenv").config();
  const missing = [];
  if (!process.env.OPENROUTER_API_KEY) missing.push("OPENROUTER_API_KEY");
  if (!process.env.MONGODB_URI) missing.push("MONGODB_URI");
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }

  const port = Number(process.env.PORT) || 3000;
  return {
    aiApiKey: process.env.OPENROUTER_API_KEY,
    mongodbUri: process.env.MONGODB_URI,
    port,
    aiModel: process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free",
    aiBaseUrl: process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1",
  };
}

module.exports = { loadEnv };
