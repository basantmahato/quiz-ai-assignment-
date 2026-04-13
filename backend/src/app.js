const express = require("express");
const cors = require("cors");
const { errorMiddleware } = require("./middleware/error.middleware");
const uploadRoutes = require("./routes/upload.routes");
const quizRoutes = require("./routes/quiz.routes");
const onboardingRoutes = require("./routes/onboarding.routes");

function createApp(env) {
  const app = express();
  app.set("quizEnv", env);
  app.use(cors());
  app.use(express.json({ limit: "2mb" }));
  app.use(uploadRoutes);
  app.use("/onboarding", onboardingRoutes);
  app.use("/quiz", quizRoutes);
  app.use(errorMiddleware);
  return app;
}

module.exports = { createApp };
