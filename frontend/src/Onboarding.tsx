import { useState } from 'react'
import { completeOnboarding, initQuizFromText } from './api'
import type { Difficulty, Mcq, OnboardingCompleteResponse } from './types'

type Step = 1 | 2 | 3

const MIN_TEXT_LENGTH = 80 // characters

const DIFFICULTIES: { value: Difficulty; label: string; desc: string }[] = [
  { value: 'easy', label: 'Easy', desc: 'Foundational recall questions' },
  { value: 'medium', label: 'Medium', desc: 'Application & understanding' },
  { value: 'hard', label: 'Hard', desc: 'Analysis & deeper reasoning' },
]

type Props = {
  onComplete: (profile: OnboardingCompleteResponse & { studyText: string; questions?: Mcq[] }) => void
}

export function Onboarding({ onComplete }: Props) {
  const [step, setStep] = useState<Step>(1)
  const [name, setName] = useState('')
  const [studyText, setStudyText] = useState('')
  const [difficulty, setDifficulty] = useState<Difficulty>('medium')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [charCount, setCharCount] = useState(0)

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setStudyText(e.target.value)
    setCharCount(e.target.value.length)
  }

  const finish = async () => {
    if (studyText.trim().length < MIN_TEXT_LENGTH) {
      setError(`Please enter at least ${MIN_TEXT_LENGTH} characters of study material.`)
      return
    }
    setError(null)
    setLoading(true)
    try {
      // 1. Initialise quiz from text to get a contentId
      const quizRes = await initQuizFromText({ text: studyText.trim(), preferredDifficulty: difficulty })
      // 2. Save profile (name + contentId)
      const profile = await completeOnboarding({
        name: name.trim(),
        contentId: quizRes.contentId,
        difficulty,
      })
      onComplete({ ...profile, studyText: studyText.trim(), questions: quizRes.questions })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save profile')
    } finally {
      setLoading(false)
    }
  }

  const textOk = studyText.trim().length >= MIN_TEXT_LENGTH

  return (
    <div className="onboarding">
      <div className="step-bar">
        {([1, 2, 3] as Step[]).map((s) => (
          <div key={s} className={`step-dot ${step === s ? 'active' : step > s ? 'done' : ''}`} aria-hidden="true" />
        ))}
      </div>
      <p className="step-indicator" aria-live="polite">
        Step {step} of 3
      </p>

      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}

      {/* ── Step 1: Name ── */}
      {step === 1 ? (
        <section className="panel" aria-labelledby="ob-name-title">
          <h2 id="ob-name-title" className="panel-title">
            👋 What should we call you?
          </h2>
          <p className="panel-help">We'll personalise your quiz experience with your name.</p>
          <label className="field">
            <span className="label">Your name</span>
            <input
              id="ob-name-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Alex"
              autoComplete="name"
              disabled={loading}
            />
          </label>
          <div className="actions">
            <button
              id="ob-step1-continue"
              type="button"
              className="btn primary"
              disabled={loading || !name.trim()}
              onClick={() => setStep(2)}
            >
              Continue →
            </button>
          </div>
        </section>
      ) : null}

      {/* ── Step 2: Study Material ── */}
      {step === 2 ? (
        <section className="panel" aria-labelledby="ob-content-title">
          <h2 id="ob-content-title" className="panel-title">
            📝 Enter your study material
          </h2>
          <p className="panel-help">
            Paste or type any text — notes, a chapter summary, definitions, or any topic you want to be quizzed on.
          </p>
          <label className="field">
            <span className="label">Study material</span>
            <textarea
              id="ob-text-input"
              className="study-textarea"
              value={studyText}
              onChange={handleTextChange}
              placeholder="Type or paste your study notes here…&#10;&#10;For example:&#10;Photosynthesis is the process by which green plants convert sunlight into glucose using carbon dioxide and water…"
              disabled={loading}
              rows={10}
              spellCheck
            />
          </label>
          <p className={`char-count ${textOk ? 'ok' : ''}`}>
            {charCount} characters{!textOk ? ` — need at least ${MIN_TEXT_LENGTH}` : ' ✓'}
          </p>
          <div className="actions">
            <button id="ob-step2-back" type="button" className="btn secondary" disabled={loading} onClick={() => setStep(1)}>
              ← Back
            </button>
            <button
              id="ob-step2-continue"
              type="button"
              className="btn primary"
              disabled={loading || !textOk}
              onClick={() => setStep(3)}
            >
              Continue →
            </button>
          </div>
        </section>
      ) : null}

      {/* ── Step 3: Difficulty ── */}
      {step === 3 ? (
        <section className="panel" aria-labelledby="ob-diff-title">
          <h2 id="ob-diff-title" className="panel-title">
            🎯 Choose your difficulty
          </h2>
          <p className="panel-help">We'll use this to pitch your first set of questions.</p>
          <fieldset className="difficulty-fieldset">
            <legend className="visually-hidden">Difficulty</legend>
            <div className="difficulty-options">
              {DIFFICULTIES.map(({ value, label, desc }) => (
                <label key={value} className={`difficulty-option ${difficulty === value ? 'selected' : ''}`}>
                  <input
                    type="radio"
                    name="difficulty"
                    value={value}
                    checked={difficulty === value}
                    onChange={() => setDifficulty(value)}
                    disabled={loading}
                  />
                  <span className="diff-label">
                    <strong>{label}</strong>
                    <span className="diff-desc">{desc}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="actions">
            <button id="ob-step3-back" type="button" className="btn secondary" disabled={loading} onClick={() => setStep(2)}>
              ← Back
            </button>
            <button
              id="ob-step3-finish"
              type="button"
              className="btn primary"
              disabled={loading}
              onClick={finish}
            >
              {loading ? 'Generating quiz…' : 'Start quiz →'}
            </button>
          </div>
        </section>
      ) : null}
    </div>
  )
}
