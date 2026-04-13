export type Mcq = {
  question: string
  options: string[]
  correctAnswer: string
  topic: string
  difficulty: string
}

export type QuizInitResponse = {
  contentId: string
  questions: Mcq[]
}

export type QuizAnswerResponse = {
  isCorrect: boolean
  nextQuestion: Mcq
  updatedMastery: Record<string, number>
}

export type Difficulty = 'easy' | 'medium' | 'hard'

export type OnboardingCompleteResponse = {
  userId: string
  name: string
  contentId: string
  difficulty: Difficulty
}
