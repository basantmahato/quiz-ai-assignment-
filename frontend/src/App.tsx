import { useCallback, useEffect, useState } from 'react'
import { initQuizFromText, initQuizFromContentId, submitAnswer } from './api'
import { Onboarding } from './Onboarding'
import type { Difficulty, Mcq, OnboardingCompleteResponse } from './types'

const USER_ID_KEY = 'adaptive_quiz_user_id'
const ONBOARDED_KEY = 'adaptive_quiz_onboarded'
const DISPLAY_NAME_KEY = 'adaptive_quiz_display_name'
const PREFERRED_DIFF_KEY = 'adaptive_quiz_preferred_difficulty'
const CONTENT_ID_KEY = 'adaptive_quiz_content_id'
const STUDY_TEXT_KEY = 'adaptive_quiz_study_text'

function readOnboarded(): boolean {
  try { return localStorage.getItem(ONBOARDED_KEY) === '1' } catch { return false }
}
function readDisplayName(): string {
  try { return localStorage.getItem(DISPLAY_NAME_KEY)?.trim() || '' } catch { return '' }
}
function readPreferredDifficulty(): Difficulty | '' {
  try {
    const v = localStorage.getItem(PREFERRED_DIFF_KEY)?.trim().toLowerCase()
    if (v === 'easy' || v === 'medium' || v === 'hard') return v
  } catch { /* ignore */ }
  return ''
}
function loadUserId(): string {
  try { return localStorage.getItem(USER_ID_KEY)?.trim() || '' } catch { return '' }
}
function loadContentId(): string {
  try { return localStorage.getItem(CONTENT_ID_KEY)?.trim() || '' } catch { return '' }
}
function readStudyText(): string {
  try { return localStorage.getItem(STUDY_TEXT_KEY)?.trim() || '' } catch { return '' }
}

export default function App() {
  const [onboarded, setOnboarded] = useState(readOnboarded)
  const [displayName, setDisplayName] = useState(readDisplayName)
  const [preferredDifficulty, setPreferredDifficulty] = useState<Difficulty | ''>(readPreferredDifficulty)
  const [userId, setUserId] = useState(() => (readOnboarded() ? loadUserId() : ''))
  const [contentId, setContentId] = useState(() => (readOnboarded() ? loadContentId() : ''))

  // Quiz state
  const [initialQuestions, setInitialQuestions] = useState<Mcq[] | null>(null)
  const [initialIndex, setInitialIndex] = useState(0)
  const [currentQuestion, setCurrentQuestion] = useState<Mcq | null>(null)
  const [mastery, setMastery] = useState<Record<string, number>>({})
  const [lastCorrect, setLastCorrect] = useState<boolean | null>(null)
  const [selectedOption, setSelectedOption] = useState<string>('')

  // Study text — persisted to localStorage so it survives a page refresh
  const [studyText, setStudyText] = useState(() => (readOnboarded() ? readStudyText() : ''))

  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [inQuiz, setInQuiz] = useState(false)
  const [score, setScore] = useState({ correct: 0, wrong: 0 })

  useEffect(() => {
    if (!onboarded || !userId) return
    try {
      localStorage.setItem(USER_ID_KEY, userId)
    } catch { /* ignore */ }
  }, [userId, onboarded])

  useEffect(() => {
    if (!onboarded) return
    try {
      localStorage.setItem(STUDY_TEXT_KEY, studyText)
    } catch { /* ignore */ }
  }, [studyText, onboarded])

  const resetQuiz = useCallback(() => {
    setInitialQuestions(null)
    setInitialIndex(0)
    setCurrentQuestion(null)
    setMastery({})
    setLastCorrect(null)
    setSelectedOption('')
    setError(null)
    setInQuiz(false)
    setScore({ correct: 0, wrong: 0 })
  }, [])

  const handleOnboardingComplete = useCallback(
    (profile: OnboardingCompleteResponse & { studyText: string; questions?: Mcq[] }) => {
      try {
        localStorage.setItem(ONBOARDED_KEY, '1')
        localStorage.setItem(USER_ID_KEY, profile.userId)
        localStorage.setItem(DISPLAY_NAME_KEY, profile.name)
        localStorage.setItem(PREFERRED_DIFF_KEY, profile.difficulty)
        localStorage.setItem(CONTENT_ID_KEY, profile.contentId)
      } catch { /* ignore */ }
      setUserId(profile.userId)
      setContentId(profile.contentId)
      setDisplayName(profile.name)
      setPreferredDifficulty(profile.difficulty)
      setStudyText(profile.studyText)
      setOnboarded(true)
      setError(null)

      if (profile.questions && profile.questions.length > 0) {
        setInitialQuestions(profile.questions)
        setInitialIndex(0)
        setCurrentQuestion(profile.questions[0])
        setMastery({})
        setSelectedOption('')
        setInQuiz(true)
      }
    },
    []
  )

  const handleStartQuiz = useCallback(async () => {
    if (!studyText.trim() && !contentId.trim()) {
      setError('No study material found. Please change your profile and re-enter text.')
      return
    }
    setError(null)
    setLoading(true)
    setLastCorrect(null)
    try {
      const res = contentId.trim()
        ? await initQuizFromContentId({ contentId: contentId.trim(), preferredDifficulty: preferredDifficulty || undefined })
        : await initQuizFromText({ text: studyText.trim(), preferredDifficulty: preferredDifficulty || undefined })

      setContentId(res.contentId)
      setInitialQuestions(res.questions)
      setInitialIndex(0)
      setCurrentQuestion(res.questions[0] ?? null)
      setMastery({})
      setSelectedOption('')
      setInQuiz(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Quiz init failed')
    } finally {
      setLoading(false)
    }
  }, [studyText, contentId, preferredDifficulty])

  const handleSubmitAnswer = async () => {
    if (!currentQuestion || !contentId.trim() || !selectedOption || !userId.trim()) return
    setError(null)
    setLoading(true)
    try {
      const res = await submitAnswer({
        question: currentQuestion.question,
        selectedOption,
        correctAnswer: currentQuestion.correctAnswer,
        topic: currentQuestion.topic,
        userId: userId.trim(),
        contentId: contentId.trim(),
      })
      setLastCorrect(res.isCorrect)
      setMastery(res.updatedMastery)
      setScore(prev => res.isCorrect
        ? { ...prev, correct: prev.correct + 1 }
        : { ...prev, wrong: prev.wrong + 1 }
      )
      setSelectedOption('')

      const queue = initialQuestions
      if (queue && initialIndex < queue.length - 1) {
        const nextIdx = initialIndex + 1
        setInitialIndex(nextIdx)
        setCurrentQuestion(queue[nextIdx]!)
      } else {
        setCurrentQuestion(res.nextQuestion)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submit failed')
    } finally {
      setLoading(false)
    }
  }

  const changeProfile = useCallback(() => {
    try {
      localStorage.removeItem(ONBOARDED_KEY)
      localStorage.removeItem(USER_ID_KEY)
      localStorage.removeItem(DISPLAY_NAME_KEY)
      localStorage.removeItem(PREFERRED_DIFF_KEY)
      localStorage.removeItem(CONTENT_ID_KEY)
      localStorage.removeItem(STUDY_TEXT_KEY)
    } catch { /* ignore */ }
    setOnboarded(false)
    setUserId('')
    setDisplayName('')
    setPreferredDifficulty('')
    setContentId('')
    setStudyText('')
    resetQuiz()
  }, [resetQuiz])

  // ── Onboarding screen ──
  if (!onboarded) {
    return (
      <div className="app">
        <header className="header">
          <h1 className="title">Adaptive Quiz</h1>
          <p className="lede">Set up your profile and we'll generate a personalised quiz in seconds.</p>
        </header>
        <Onboarding onComplete={handleOnboardingComplete} />
      </div>
    )
  }

  // ── Main quiz screen ──
  return (
    <div className="app">
      <header className="header">
        <h1 className="title">Adaptive Quiz</h1>
        <p className="lede">
          Hi{displayName ? `, ${displayName}` : ''}!
          {preferredDifficulty ? <> · <strong>{preferredDifficulty}</strong> mode</> : null}
        </p>
        <button id="change-profile-btn" type="button" className="btn linkish" onClick={changeProfile}>
          Change profile
        </button>
      </header>

      {error ? (
        <p className="error" role="alert">{error}</p>
      ) : null}

      {/* ── Not yet in quiz: show start hero ── */}
      {!inQuiz && !loading ? (
        <section className="panel" aria-label="Start quiz">
          <div className="start-hero">
            <span className="start-icon">🚀</span>
            <p className="start-desc">
              Ready to test yourself? We'll generate adaptive questions from your study material and keep adjusting based on your performance.
            </p>
          </div>
          <div className="actions" style={{ justifyContent: 'center' }}>
            <button
              id="start-quiz-btn"
              type="button"
              className="btn primary"
              onClick={handleStartQuiz}
              disabled={loading}
            >
              Start quiz
            </button>
          </div>
        </section>
      ) : null}

      {/* ── Loading spinner ── */}
      {loading && !inQuiz ? (
        <section className="panel" aria-live="polite" aria-label="Loading">
          <div className="spinner-wrap">
            <div className="spinner" aria-hidden="true" />
            <span className="spinner-label">Generating your questions…</span>
          </div>
        </section>
      ) : null}

      {/* ── Active quiz ── */}
      {inQuiz && currentQuestion ? (
        <section className="panel quiz" aria-label="Current question">
          {/* Score counter */}
          {(score.correct + score.wrong) > 0 ? (
            <div className="score-counter">
              <span className="score-chip correct">✓ {score.correct} correct</span>
              <span className="score-chip wrong">✗ {score.wrong} wrong</span>
            </div>
          ) : null}

          {lastCorrect !== null ? (
            <p className={lastCorrect ? 'feedback ok' : 'feedback bad'}>
              {lastCorrect ? '✅ Correct!' : '❌ Incorrect.'}
            </p>
          ) : null}

          <fieldset className="mcq">
            <legend className="question">{currentQuestion.question}</legend>
            <p className="meta">
              <span className="meta-pill">📌 {currentQuestion.topic}</span>
              <span className="meta-pill">🎯 {currentQuestion.difficulty}</span>
            </p>
            <div className="options">
              {currentQuestion.options.map((opt) => (
                <label key={opt} className={`option ${selectedOption === opt ? 'selected' : ''}`}>
                  <input
                    type="radio"
                    name="mcq-option"
                    value={opt}
                    checked={selectedOption === opt}
                    onChange={() => {
                      setLastCorrect(null)
                      setSelectedOption(opt)
                    }}
                    disabled={loading}
                  />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="actions">
            <button
              id="submit-answer-btn"
              type="button"
              className="btn primary"
              onClick={handleSubmitAnswer}
              disabled={loading || !selectedOption}
            >
              {loading ? (
                <><span className="spinner" style={{ width: 16, height: 16, borderWidth: 2, display: 'inline-block', verticalAlign: 'middle', marginRight: 6 }} />Loading next…</>
              ) : 'Submit answer'}
            </button>
            <button
              id="reset-quiz-btn"
              type="button"
              className="btn secondary"
              onClick={resetQuiz}
              disabled={loading}
            >
              Start over
            </button>
          </div>
        </section>
      ) : null}

      {/* ── Mastery tracker ── */}
      {Object.keys(mastery).length > 0 ? (
        <section className="panel mastery" aria-label="Mastery">
          <h2 className="subhead">Topic Mastery</h2>
          <div className="mastery-chips">
            {Object.entries(mastery)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([topic, score]) => (
                <div key={topic} className="mastery-chip">
                  <span>{topic}</span>
                  <div className="mastery-chip-bar">
                    <div
                      className="mastery-chip-bar-fill"
                      style={{ width: `${Math.round(score * 100)}%` }}
                    />
                  </div>
                  <span>{Math.round(score * 100)}%</span>
                </div>
              ))}
          </div>
        </section>
      ) : null}
    </div>
  )
}
