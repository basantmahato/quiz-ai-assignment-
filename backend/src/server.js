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
