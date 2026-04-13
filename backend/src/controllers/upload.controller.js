const path = require("path");
const { processUpload } = require("../services/upload.service");

function getExt(filename) {
  return path.extname(filename || "").toLowerCase();
}

function assertAllowedFile(file) {
  if (!file?.buffer) {
    const err = new Error("Missing file field");
    err.statusCode = 400;
    throw err;
  }
  const ext = getExt(file.originalname);
  const okExt = ext === ".pdf" || ext === ".txt";
  if (!okExt) {
    const err = new Error("Only .pdf and .txt uploads are allowed");
    err.statusCode = 400;
    throw err;
  }
  return ext;
}

async function uploadMaterial(req, res, next) {
  try {
    const file = req.file;
    const ext = assertAllowedFile(file);
    const env = req.app.get("quizEnv");
    const result = await processUpload({ buffer: file.buffer, ext }, env);
    res.status(201).json({
      contentId: result.contentId,
      chunkCount: result.chunkCount,
      message: "Upload indexed successfully",
      preview: result.preview,
    });
  } catch (e) {
    next(e);
  }
}

module.exports = { uploadMaterial };
