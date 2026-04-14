import type {
  OnboardingCompleteResponse,
  QuizAnswerResponse,
  QuizInitResponse,
} from './types'

// Set VITE_API_URL when the API is not same-origin (e.g. production); leave unset to use the Vite dev proxy to localhost:3000.
const API_BASE = import.meta.env.VITE_API_URL ?? 'https://quiz-ai-assignment.onrender.com'

async function readJson(res: Response): Promise<unknown> {
  const text = await res.text()
  let data: unknown = {}
  if (text) {
    try {
      data = JSON.parse(text) as unknown
    } catch {
      throw new Error(text.slice(0, 200) || 'Invalid response')
    }
  }
  if (!res.ok) {
    const msg =
      typeof data === 'object' &&
      data !== null &&
      'error' in data &&
      typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : res.statusText
    throw new Error(msg)
  }
  return data
}

/**
 * Initialise a quiz session from raw text typed/pasted by the user.
 * The backend will chunk, embed, and generate the first 3 questions.
 */
export async function initQuizFromText(payload: {
  text: string
  preferredDifficulty?: string
}) {
  const res = await fetch(`${API_BASE}/quiz/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      extractedChunks: [payload.text],
      ...(payload.preferredDifficulty ? { preferredDifficulty: payload.preferredDifficulty } : {}),
    }),
  })
  return (await readJson(res)) as QuizInitResponse
}

/**
 * Re-initialise a quiz using an already-indexed contentId.
 */
export async function initQuizFromContentId(payload: {
  contentId: string
  preferredDifficulty?: string
}) {
  const res = await fetch(`${API_BASE}/quiz/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return (await readJson(res)) as QuizInitResponse
}

export async function completeOnboarding(payload: {
  name: string
  contentId: string
  difficulty: string
  userId?: string
}) {
  const res = await fetch(`${API_BASE}/onboarding/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return (await readJson(res)) as OnboardingCompleteResponse
}

export type AnswerPayload = {
  question: string
  selectedOption: string
  correctAnswer: string
  topic: string
  userId: string
  contentId: string
}

export async function submitAnswer(payload: AnswerPayload) {
  const res = await fetch(`${API_BASE}/quiz/answer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return (await readJson(res)) as QuizAnswerResponse
}
