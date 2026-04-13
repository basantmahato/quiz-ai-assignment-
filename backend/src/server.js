/**
 * Required env: GEMINI_API_KEY, MONGODB_URI
 * Optional: PORT (default 3000), GEMINI_MODEL (default gemini-2.0-flash)
 */
const mongoose = require("mongoose");
const { loadEnv } = require("./config/env");
const { createApp } = require("./app");

async function main() {
  const env = loadEnv();
  await mongoose.connect(env.mongodbUri);
  const app = createApp(env);
  app.listen(env.port, () => {
    console.log(`Server listening on port ${env.port}`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
