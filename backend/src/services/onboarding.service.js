const crypto = require("crypto");
const ContentIndex = require("../models/contentIndex.model");
const UserProgress = require("../models/userProgress.model");

const DIFFICULTIES = new Set(["easy", "medium", "hard"]);

async function completeOnboarding(body) {
  const name = body.name != null ? String(body.name).trim() : "";
  const contentId = body.contentId != null ? String(body.contentId).trim() : "";
  const difficulty = body.difficulty != null ? String(body.difficulty).trim().toLowerCase() : "";
  const existingUserId =
    body.userId != null && String(body.userId).trim() !== ""
      ? String(body.userId).trim()
      : null;

  if (!name) {
    const err = new Error("name is required");
    err.statusCode = 400;
    throw err;
  }
  if (!contentId) {
    const err = new Error("contentId is required");
    err.statusCode = 400;
    throw err;
  }
  if (!DIFFICULTIES.has(difficulty)) {
    const err = new Error('difficulty must be one of: "easy", "medium", "hard"');
    err.statusCode = 400;
    throw err;
  }

  const index = await ContentIndex.findOne({ contentId });
  if (!index) {
    const err = new Error("contentId not found");
    err.statusCode = 404;
    throw err;
  }

  const userId = existingUserId || crypto.randomUUID();

  await UserProgress.findOneAndUpdate(
    { userId },
    {
      $set: {
        displayName: name,
        preferredDifficulty: difficulty,
        onboardingContentId: contentId,
      },
      $setOnInsert: { history: [] },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  return {
    userId,
    name,
    contentId,
    difficulty,
  };
}

module.exports = { completeOnboarding };
