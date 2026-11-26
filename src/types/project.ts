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

export type CommittedNodeOrigin = 'root' | 'typed' | 'tab'

export interface CommittedTreeNode {
  id: string
  parentId: string | null
  word: string
  origin: CommittedNodeOrigin
  /** Committed child node IDs (saved persistently so multiple essay paths can coexist) */
  children: string[]
  /** Top 5 predicted sentence continuations saved for this node */
  predictions: PredictionBranch[]
}

export interface PredictorEngine {
  readonly mode: 'mock' | 'local-webgpu' | 'local-wasm'
  readonly label: string
  predictNext(fullTextSoFar: string): Promise<{
    branches: PredictionBranch[]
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