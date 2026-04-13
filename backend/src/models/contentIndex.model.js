const mongoose = require("mongoose");

const chunkSchema = new mongoose.Schema(
  {
    text: { type: String, required: true },
    embedding: { type: [Number], default: [] },
  },
  { _id: false }
);

const contentIndexSchema = new mongoose.Schema(
  {
    contentId: { type: String, required: true, unique: true, index: true },
    chunks: { type: [chunkSchema], default: [] },
  },
  { timestamps: true }
);

// Auto-expire documents after 7 days to prevent Atlas storage bloat
contentIndexSchema.index({ createdAt: 1 }, { expireAfterSeconds: 604800 });

module.exports = mongoose.model("ContentIndex", contentIndexSchema);
