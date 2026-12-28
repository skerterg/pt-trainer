export interface Sentence {
  id: number
  block: number
  en: string
  pt: string
  alt: string[]
  introduces: string[]
}

/** A local calendar day, "YYYY-MM-DD". Compares correctly as a string. */
export type Day = string

/** Exists only once a sentence has been through Learn. */
export interface Progress {
  id: number
  /** 0 = learned, but the block check is still to do. 1 to 6 = Leitner box. */
  box: number
  due: Day
  learnedOn: Day
  /** Has passed at least one Recall. Unlocks the next block once true for a whole block. */
  passedRecall: boolean
  /** Day of the last fail. A pass on the same day is a retry and does not move the box. */
  failedOn: Day | null
  /** Time of the last change in ms. When two devices differ, the later one wins. */
  updatedAt: number
}

export type ProgressMap = ReadonlyMap<number, Progress>

export type Mode = 'learn' | 'recall'

export interface Attempt {
  sentenceId: number
  mode: Mode
  at: string
  /** speech = checked by the recognizer, self = marked by the user, override = "I said it right". */
  method: 'speech' | 'self' | 'override'
  transcript: string | null
  score: number | null
  passed: boolean
}

export interface Settings {
  dailyNew: number
  /** When dailyNew was last changed, in ms. 0 = never. */
  dailyNewAt: number
  /** Check spoken sentences with the microphone. When off, the user judges each answer. */
  speechCheck: boolean
}
