const express = require("express");
const multer = require("multer");
const { uploadMaterial } = require("../controllers/upload.controller");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const router = express.Router();
router.post("/upload", upload.single("file"), uploadMaterial);

module.exports = router;
