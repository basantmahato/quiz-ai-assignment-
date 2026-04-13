const crypto = require("crypto");
const ContentIndex = require("../models/contentIndex.model");
const UserProgress = require("../models/userProgress.model");
const { cleanText, chunkText } = require("../utils/text.util");
const { embedChunks, getRelevantChunks } = require("./rag.service");
const {
  generateInitialQuestions,
  generateAdaptiveQuestion,
} = require("./ai.service");

const CORRECT_DELTA = 0.1;
const WRONG_DELTA = 0.15;
const DEFAULT_TOPIC_SCORE = 0.5;

function topicsToObject(map) {
  if (!map) return {};
  if (map instanceof Map) return Object.fromEntries(map);
  if (typeof map?.toObject === "function") return map.toObject();
  return { ...map };
}

function normalizeForCompare(s) {
  return String(s)
    .trim()
    .toLowerCase()
    .replace(/^[a-e][\).\s]+/i, "")
    .trim();
}

function isCorrectAnswer(selectedOption, correctAnswer) {
  const a = String(selectedOption).trim().toLowerCase();
  const b = String(correctAnswer).trim().toLowerCase();
  if (a === b) return true;
  const stripA = normalizeForCompare(selectedOption);
  const stripB = normalizeForCompare(correctAnswer);
  if (stripA && stripB && stripA === stripB) return true;

  const letter = (x) => {
    const m = String(x).trim().match(/^([a-d])\b/i);
    return m ? m[1].toLowerCase() : null;
  };
  const la = letter(selectedOption);
  const lb = letter(correctAnswer);
  if (la && lb && la === lb) return true;

  return false;
}

function buildInitRetrievalQuery(chunks) {
  const joined = chunks.map((c) => c.text).join("\n");
  const words = joined.split(/\s+/).filter(Boolean);
  const head = words.slice(0, 200).join(" ");
  if (!head.trim()) return "key concepts and definitions";
  return `${head}\n\nkey concepts and definitions`;
}

async function resolveChunksForInit({ contentId, extractedChunks }, env) {
  if (contentId) {
    const doc = await ContentIndex.findOne({ contentId });
    if (!doc) {
      const err = new Error("contentId not found");
      err.statusCode = 404;
      throw err;
    }
    return { contentId, embedded: doc.chunks.map((c) => ({ text: c.text, embedding: c.embedding })) };
  }

  const pieces = extractedChunks.map((s) => cleanText(String(s))).filter(Boolean);
  if (!pieces.length) {
    const err = new Error("extractedChunks produced no text after cleaning");
    err.statusCode = 400;
    throw err;
  }
  const merged = pieces.join("\n\n");
  const textChunks = chunkText(merged);
  if (!textChunks.length) {
    const err = new Error("Could not chunk extracted text");
    err.statusCode = 400;
    throw err;
  }

  const embedded = await embedChunks(textChunks);
  const newId = crypto.randomUUID();
  await ContentIndex.create({ contentId: newId, chunks: embedded });
  return { contentId: newId, embedded };
}

async function initQuiz(body, env) {
  const hasId = body.contentId != null && body.contentId !== "";
  const hasChunks =
    Array.isArray(body.extractedChunks) && body.extractedChunks.length > 0;
  if (hasId === hasChunks) {
    const err = new Error("Provide exactly one of contentId or extractedChunks");
    err.statusCode = 400;
    throw err;
  }

  const { contentId, embedded } = await resolveChunksForInit(
    {
      contentId: hasId ? String(body.contentId) : undefined,
      extractedChunks: hasChunks ? body.extractedChunks : undefined,
    },
    env
  );

  const query = buildInitRetrievalQuery(embedded);
  let contextTexts = await getRelevantChunks(query, embedded, 3);
  if (!contextTexts.length) {
    contextTexts = embedded.slice(0, 3).map((c) => c.text);
  }

  const preferredDifficulty =
    body.preferredDifficulty != null &&
    ["easy", "medium", "hard"].includes(String(body.preferredDifficulty).toLowerCase())
      ? String(body.preferredDifficulty).toLowerCase()
      : null;

  const questions = await generateInitialQuestions(
    contextTexts,
    env.geminiApiKey,
    env.geminiModel,
    preferredDifficulty,
    env.geminiBaseUrl
  );

  return { contentId, questions };
}

async function submitAnswer(body, env) {
  const {
    question,
    selectedOption,
    correctAnswer,
    topic,
    userId,
    contentId,
  } = body;

  if (!contentId) {
    const err = new Error("contentId is required");
    err.statusCode = 400;
    throw err;
  }

  const doc = await ContentIndex.findOne({ contentId: String(contentId) });
  if (!doc) {
    const err = new Error("contentId not found");
    err.statusCode = 404;
    throw err;
  }

  const embedded = doc.chunks.map((c) => ({ text: c.text, embedding: c.embedding }));
  const isCorrect = isCorrectAnswer(selectedOption, correctAnswer);

  let progress = await UserProgress.findOne({ userId: String(userId) });
  if (!progress) {
    progress = new UserProgress({ userId: String(userId), topics: new Map() });
  }

  const topicKey = String(topic);
  const prev = progress.topics.get(topicKey);
  const base =
    prev === undefined || prev === null ? DEFAULT_TOPIC_SCORE : prev;
  let score = base + (isCorrect ? CORRECT_DELTA : -WRONG_DELTA);
  score = Math.max(0, Math.min(1, score));
  progress.topics.set(topicKey, score);
  progress.history.push({
    question: String(question),
    topic: topicKey,
    isCorrect,
    createdAt: new Date(),
  });
  await progress.save();

  const ragQuery = `${topicKey} ${String(question)}`.slice(0, 8000);
  let relevant = await getRelevantChunks(ragQuery, embedded, 3);
  if (!relevant.length) {
    relevant = embedded.slice(0, 3).map((c) => c.text);
  }

  const nextQuestion = await generateAdaptiveQuestion(
    {
      question: String(question),
      correctAnswer: String(correctAnswer),
      userAnswer: String(selectedOption),
      topic: topicKey,
      relevantChunks: relevant,
      wasCorrect: isCorrect,
    },
    env.geminiApiKey,
    env.geminiModel,
    env.geminiBaseUrl
  );

  return {
    isCorrect,
    nextQuestion,
    updatedMastery: topicsToObject(progress.topics),
  };
}

module.exports = {
  initQuiz,
  submitAnswer,
  isCorrectAnswer,
};
