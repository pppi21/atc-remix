export interface ProseSlotData {
  id: string
  sectionLabel: string
  heading?: string
  targetWords: number
  purposeNote: string
  promptBullets: string[]
  /** Leo writes his prose directly here; leave empty to display the Draft 1 slot guide. */
  draftText: string
}

export interface CitationEntry {
  id: string
  shortLabel: string
  mlaHtml: string
  url?: string
}

export interface PredictionBranch {
  id: string
  /** First predicted whole word of this branch */
  word: string
  /** Estimated probability from 0 to 1 */
  probability: number
  /** Remaining words completing the sentence after `word` (without repeating `word`) */
  restOfSentence: string
  /** Complete sentence continuation starting from `word` */
  fullContinuation: string
}

export type WordOrigin = 'human-offscript' | 'human-top5' | 'ai-fastforward'

export interface TreeWordNode {
  id: string
  index: number
  word: string
  origin: WordOrigin
  /** Model's estimated probability for the word actually chosen (0..1) */
  chosenProbability: number
  /** Rank among top 5 if matched (1..5), or null if outside top 5 */
  matchedRank: number | null
  /** ID grouping all words inserted together by a single Tab press */
  fastForwardGroupId: string | null
  /** Top 5 predicted next-word branches generated AFTER this word */
  branches: PredictionBranch[]
  /** True while background rollout for branches #2-#5 is still running */
  branchesLoading?: boolean
}

export interface PredictorEngine {
  readonly mode: 'mock' | 'local-webgpu' | 'local-wasm'
  readonly label: string
  predictNext(fullTextSoFar: string): Promise<{
    branches: PredictionBranch[]
    /** Optional estimate of probability for an arbitrary chosen word given prior text */
    scoreWord?: (word: string) => number
  }>
}

export type ModelProvider = 'ChatGPT' | 'Gemini' | 'Claude'

export interface RepeatedPhrase {
  id: string
  phrase: string
  essayCount: number
  providers: ModelProvider[]
  category: 'opening' | 'framing' | 'cliche' | 'conclusion'
}

export interface RecurringIdea {
  id: string
  title: string
  description: string
  essayCount: number
  byProvider: Record<ModelProvider, number>
  sampleExcerpts: Array<{
    essayId: string
    provider: ModelProvider
    runNumber: number
    excerpt: string
  }>
}

export interface CorpusEssay {
  id: string
  provider: ModelProvider
  modelId: string
  runNumber: number
  title: string
  openingSentence: string
  thesisSentence: string
  closingSentence: string
  fullText: string
  matchedPhraseIds: string[]
  matchedIdeaIds: string[]
}