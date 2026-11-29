export interface ProseSlotData {
  id: string
  sectionLabel: string
  heading?: string
  targetWords: number
  purposeNote: string
  /** One-sentence placeholder shown in the simplified showcase view. */
  simplePlaceholder?: string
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

export type TrieNodeOrigin = 'root' | 'typed' | 'tab'

export interface TrieNode {
  id: string
  parentId: string | null
  word: string
  origin: TrieNodeOrigin
  /** Child lookup keyed by exact word so revisiting a word reuses the existing path */
  children: Record<string, string>
  /** Saved top-5 predicted sentence continuations after this node */
  predictions: PredictionBranch[]
}

export type WordTrie = Record<string, TrieNode>

export type ModelPhase = 'idle' | 'loading' | 'ready' | 'error'

export interface ModelStatus {
  phase: ModelPhase
  progress?: number
  backend?: 'local-webgpu' | 'local-wasm'
  modelLabel?: string
  error?: string
}

export interface PredictorEngine {
  readonly mode: 'mock' | 'local-webgpu' | 'local-wasm'
  readonly label: string
  predictNext(fullTextSoFar: string): Promise<{
    branches: PredictionBranch[]
  }>
}

export type ModelProvider = 'Claude Sonnet' | 'Claude Haiku' | 'Gemini'

export type ProviderCounts = Record<ModelProvider, number>

export interface RepeatedPhrase {
  id: string
  phrase: string
  category: 'title' | 'opening' | 'evidence' | 'framing'
  essayCount: number
  providers: ModelProvider[]
  byProvider: ProviderCounts
}

export interface SharedSource {
  id: string
  citation: string
  title: string
  essayCount: number
  essayIds: string[]
  byProvider: ProviderCounts
}

export interface RecurringIdea {
  id: string
  title: string
  description: string
  essayCount: number
  byProvider: ProviderCounts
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
  wordCount: number
  title: string
  openingSentence: string
  thesisSentence: string
  closingSentence: string
  fullText: string
  matchedPhraseIds: string[]
  matchedSourceIds: string[]
}

export interface CorpusMetadata {
  generatedDate: string
  totalEssays: number
  models: Array<{
    provider: ModelProvider
    modelId: string
    runs: number
  }>
  prompt: string
  promptNote: string
  similarity: {
    withinModelAvg: number
    acrossModelAvg: number
  }
}

export interface CorpusData {
  metadata: CorpusMetadata
  repeatedPhrases: RepeatedPhrase[]
  sharedSources: SharedSource[]
  recurringIdeas: RecurringIdea[]
  essays: CorpusEssay[]
}
