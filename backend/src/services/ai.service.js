const OpenAI = require("openai");
const { acquire } = require("../utils/rateLimiter");

// ── Retry config ──────────────────────────────────────────────────────────────
// OpenRouter free API limits vary. Our rate limiter caps at 10 RPM (6 s gap).
// If we still get a 429 (burst / shared quota), we retry with backoff.
const MAX_RETRIES = 3;
const BASE_DELAY_MS = 15_000; // 15 s, 30 s, 60 s

/**
 * Returns an OpenAI client pointed at the OpenAI-compatible endpoint.
 * maxRetries: 0 — we manage retries ourselves.
 */
function getClient(apiKey, baseUrl) {
  return new OpenAI({ apiKey, baseURL: baseUrl, maxRetries: 0 });
}

/** Sleeps for `ms` milliseconds. */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Honours the Retry-After header when present, otherwise exponential backoff.
 */
function getDelayMs(err, attempt) {
  const retryAfter =
    err?.headers?.["retry-after"] ??
    err?.response?.headers?.["retry-after"] ??
    err?.error?.headers?.["retry-after"];

  if (retryAfter) {
    const s = parseInt(String(retryAfter), 10);
    if (!isNaN(s) && s > 0) return (s + 2) * 1000;
  }
  return BASE_DELAY_MS * Math.pow(2, attempt); // 15 s → 30 s → 60 s
}

function isRetryableRateLimitError(err) {
  const status = err?.status ?? err?.response?.status ?? err?.statusCode;
  const msg = String(err?.message ?? "").toLowerCase();
  
  if (msg.includes("limit: 0") || msg.includes("upstream")) {
    // If the limit is 0, the API key does not have free tier access.
    // If it mentions "upstream", openrouter is globally rate-limited out of our control.
    // This is not retryable on our end without waiting hours.
    return false;
  }

  return (
    status === 429 ||
    msg.includes("429") ||
    msg.includes("rate limit") ||
    msg.includes("quota") ||
    msg.includes("resource_exhausted")
  );
}

/**
 * Makes a rate-limited, auto-retrying chat completion call to the AI API.
 */
async function chatJson({ apiKey, baseUrl, model, system, user }) {
  const client = getClient(apiKey, baseUrl);
  let lastErr;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    // ── Wait for a rate-limit slot before each attempt ──
    await acquire();

    try {
      const completion = await client.chat.completions.create({
        model,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        temperature: 0.4,
      });

      const content = completion.choices[0]?.message?.content;
      if (!content) throw new Error("Empty model response");
      return parseJsonContent(content);
    } catch (err) {
      if (!isRetryableRateLimitError(err)) throw err; // non-rate-limit → bubble up

      lastErr = err;
      if (attempt === MAX_RETRIES) break; // no more retries

      const delayMs = getDelayMs(err, attempt);
      console.warn(
        `[ai.service] 429 rate limit — waiting ${delayMs / 1000}s (retry ${attempt + 1}/${MAX_RETRIES})`
      );
      await sleep(delayMs);
    }
  }

  const friendly = new Error(
    "The AI service is rate-limited. Please wait 60 seconds and try again."
  );
  friendly.statusCode = 429;
  friendly.cause = lastErr;
  throw friendly;
}

// ── JSON parsing ──────────────────────────────────────────────────────────────

function parseJsonContent(raw) {
  const trimmed = String(raw).trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error("Model did not return valid JSON");
  }
}

// ── Public functions ──────────────────────────────────────────────────────────

const MCQ_SHAPE_HINT = `Return a single JSON object (not a bare array) with a key "questions" or "nextQuestion" as specified. Each MCQ must have: "question" (string), "options" (array of exactly 4 distinct strings), "correctAnswer" (string: either the letter A/B/C/D or the exact text of the correct option), "topic" (short string), "difficulty" (one of: "easy", "medium", "hard"). The word json appears in this instruction for structured output.`;

async function generateInitialQuestions(contextChunks, apiKey, model, preferredDifficulty, baseUrl) {
  const context = contextChunks.join("\n\n---\n\n").slice(0, 12000);
  const system = `You write educational multiple-choice quizzes strictly grounded in the provided context. ${MCQ_SHAPE_HINT}`;
  const levelHint =
    preferredDifficulty && ["easy", "medium", "hard"].includes(preferredDifficulty)
      ? ` The learner asked for ${preferredDifficulty} difficulty: pitch all three questions at that level and set each question's "difficulty" field to "${preferredDifficulty}".`
      : "";
  const user = `Context material:\n${context}\n\nCreate exactly 3 multiple-choice questions from the above context.${levelHint} Respond with JSON in this shape: { "questions": [ /* 3 MCQ objects */ ] }. Ensure options are plausible and only one is correct based on the context.`;

  const parsed = await chatJson({ apiKey, baseUrl, model, system, user });
  if (!parsed.questions || !Array.isArray(parsed.questions)) {
    throw new Error('Model output missing "questions" array');
  }
  return parsed.questions;
}

async function generateAdaptiveQuestion(params, apiKey, model, baseUrl) {
  const { question, correctAnswer, userAnswer, topic, relevantChunks, wasCorrect } = params;

  const context = relevantChunks.join("\n\n---\n\n").slice(0, 12000);
  const baseFacts = `Prior question: ${question}\nCorrect answer (canonical): ${correctAnswer}\nLearner response: ${userAnswer}\nTopic label: ${topic}\nLearner was ${wasCorrect ? "CORRECT" : "WRONG"}.`;

  const instruction = wasCorrect
    ? `Write ONE harder or deeper follow-up MCQ on the same topic (${topic}), building on what they got right.`
    : `Write ONE remedial MCQ on the same topic (${topic}) that reinforces the concept they missed.`;

  const system = `You adapt quiz questions for knowledge tracing. ${MCQ_SHAPE_HINT}`;
  const user = `${baseFacts}\n\nSupporting context:\n${context}\n\n${instruction}\nRespond with JSON: { "nextQuestion": { /* one MCQ object */ } }.`;

  const parsed = await chatJson({ apiKey, baseUrl, model, system, user });
  if (!parsed.nextQuestion || typeof parsed.nextQuestion !== "object") {
    throw new Error('Model output missing "nextQuestion" object');
  }
  return parsed.nextQuestion;
}

module.exports = { generateInitialQuestions, generateAdaptiveQuestion };
