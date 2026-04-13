const mongoose = require("mongoose");

const historyEntrySchema = new mongoose.Schema(
  {
    question: { type: String, required: true },
    topic: { type: String, required: true },
    isCorrect: { type: Boolean, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const userProgressSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    displayName: { type: String, default: "" },
    preferredDifficulty: {
      type: String,
      enum: ["easy", "medium", "hard"],
      default: "medium",
    },
    onboardingContentId: { type: String, default: "" },
    topics: {
      type: Map,
      of: Number,
      default: () => new Map(),
    },
    history: { type: [historyEntrySchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model("UserProgress", userProgressSchema);
