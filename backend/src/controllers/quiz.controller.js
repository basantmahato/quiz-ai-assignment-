const { initQuiz, submitAnswer } = require("../services/quiz.service");

function normalizeMcq(q) {
  if (!q || typeof q !== "object") return null;
  const options = Array.isArray(q.options) ? q.options.map(String) : [];
  return {
    question: String(q.question || ""),
    options,
    correctAnswer: String(q.correctAnswer || ""),
    topic: String(q.topic || "general"),
    difficulty: String(q.difficulty || "medium"),
  };
}

function validateMcq(q, label) {
  const n = normalizeMcq(q);
  if (!n.question) {
    const err = new Error(`${label}: missing question`);
    err.statusCode = 502;
    throw err;
  }
  if (n.options.length !== 4) {
    const err = new Error(`${label}: expected 4 options`);
    err.statusCode = 502;
    throw err;
  }
  return n;
}

async function quizInit(req, res, next) {
  try {
    const env = req.app.get("quizEnv");
    const { contentId, questions } = await initQuiz(req.body || {}, env);
    const list = (questions || [])
      .slice(0, 3)
      .map((q, i) => {
        try { return validateMcq(q, `questions[${i}]`); }
        catch { return null; }
      })
      .filter(Boolean);
    if (list.length === 0) {
      const err = new Error("Model returned no valid questions — please try again");
      err.statusCode = 502;
      throw err;
    }
    res.json({ contentId, questions: list });
  } catch (e) {
    next(e);
  }
}

async function quizAnswer(req, res, next) {
  try {
    const b = req.body || {};
    const required = ["question", "selectedOption", "correctAnswer", "topic", "userId", "contentId"];
    for (const k of required) {
      if (b[k] === undefined || b[k] === null || b[k] === "") {
        const err = new Error(`Missing required field: ${k}`);
        err.statusCode = 400;
        throw err;
      }
    }
    const env = req.app.get("quizEnv");
    const out = await submitAnswer(b, env);
    const nextQ = validateMcq(out.nextQuestion, "nextQuestion");
    res.json({
      isCorrect: out.isCorrect,
      nextQuestion: nextQ,
      updatedMastery: out.updatedMastery,
    });
  } catch (e) {
    next(e);
  }
}

module.exports = { quizInit, quizAnswer };
