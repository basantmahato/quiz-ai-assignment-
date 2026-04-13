const express = require("express");
const { uploadMaterial } = require("../controllers/upload.controller");

const router = express.Router();
router.post("/upload", uploadMaterial);

module.exports = router;
