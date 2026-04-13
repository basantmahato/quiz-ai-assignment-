const express = require("express");
const { quizInit, quizAnswer } = require("../controllers/quiz.controller");

const router = express.Router();
router.post("/init", quizInit);
router.post("/answer", quizAnswer);

module.exports = router;
