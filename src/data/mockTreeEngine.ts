import type { PredictionBranch, PredictorEngine } from '../types/project'

/**
 * Context-aware Draft 1 wireframe predictor for Piece 2.
 * Implements the exact PredictorEngine interface that the live in-browser
 * WebGPU/WASM Transformers.js Web Worker will replace in Phase 2.
 */

interface MockRule {
  test: (lastWord: string, tail: string, atSentenceStart: boolean) => boolean
  branches: Array<{ word: string; prob: number; rest: string }>
}

const RULES: MockRule[] = [
  {
    test: (_w, _t, atStart) => atStart,
    branches: [
      { word: 'However,', prob: 0.31, rest: 'having an entire browser open during lecture makes it almost impossible to stay focused.' },
      { word: 'The', prob: 0.24, rest: 'real issue is not the laptop itself, but how easily one notification breaks your train of thought.' },
      { word: 'In', prob: 0.16, rest: 'practice, most students end up transcribing slides word for word instead of actually processing the lecture.' },
      { word: 'While', prob: 0.11, rest: 'typing lets you capture more detail, it also invites constant multitasking.' },
      { word: 'When', prob: 0.07, rest: 'you open a laptop to take notes, every distraction on the internet sits one tab away.' },
    ],
  },
  {
    test: (w) => ['however', 'yet', 'but', 'still'].includes(w),
    branches: [
      { word: 'the', prob: 0.29, rest: 'speed of typing often hides how little of the lecture actually sticks afterward.' },
      { word: 'having', prob: 0.21, rest: 'an open browser right in front of you turns every quiet moment into a tab switch.' },
      { word: 'most', prob: 0.15, rest: 'students underestimate how much divided attention costs them before an exam.' },
      { word: 'that', prob: 0.12, rest: 'convenience comes with a quiet trade-off in comprehension.' },
      { word: 'typing', prob: 0.08, rest: 'faster does not mean thinking more clearly during class.' },
    ],
  },
  {
    test: (w) => ['the', 'this', 'that', 'a', 'an'].includes(w),
    branches: [
      { word: 'problem', prob: 0.28, rest: 'is that a single notification pulls your attention away for minutes at a time.' },
      { word: 'habit', prob: 0.19, rest: 'of switching tabs becomes automatic before you even realize you missed a slide.' },
      { word: 'screen', prob: 0.16, rest: 'in front of you quietly competes with the professor for every second of focus.' },
      { word: 'temptation', prob: 0.11, rest: 'to check messages during a slow slide is almost impossible to ignore.' },
      { word: 'difference', prob: 0.08, rest: 'between copying notes and understanding them shows up the night before the midterm.' },
    ],
  },
  {
    test: (w) => ['i', 'we', 'you', 'students', 'they', 'everyone'].includes(w),
    branches: [
      { word: 'end', prob: 0.27, rest: 'up copying slides verbatim without really thinking about what the professor just explained.' },
      { word: 'often', prob: 0.22, rest: 'convince ourselves that we can multitask without losing the thread of the lecture.' },
      { word: 'tell', prob: 0.15, rest: 'ourselves we will just check one message and suddenly ten minutes are gone.' },
      { word: 'rarely', prob: 0.12, rest: 'notice how fragmented our notes look until we try to study from them later.' },
      { word: 'keep', prob: 0.09, rest: 'five tabs open and call it productivity.' },
    ],
  },
  {
    test: (w) => ['is', 'are', 'was', 'becomes', 'feels', 'seems'].includes(w),
    branches: [
      { word: 'that', prob: 0.33, rest: 'switching between notes and messages drains focus far faster than anyone admits.' },
      { word: 'not', prob: 0.21, rest: 'just distracting for the person typing, but for everyone sitting two rows behind them.' },
      { word: 'easy', prob: 0.14, rest: 'to justify in the moment because your Google Doc looks full by the end of class.' },
      { word: 'hard', prob: 0.11, rest: 'to resist when the lecture slows down for even thirty seconds.' },
      { word: 'worth', prob: 0.07, rest: 'rethinking before finals week arrives.' },
    ],
  },
  {
    test: (w) => ['because', 'since', 'when', 'if', 'while', 'although'].includes(w),
    branches: [
      { word: 'the', prob: 0.26, rest: 'laptop makes it effortless to look busy while tuning out half the room.' },
      { word: 'typing', prob: 0.21, rest: 'lets you record every sentence without deciding what actually matters.' },
      { word: 'your', prob: 0.17, rest: 'attention splits between the speaker and whatever badge just lit up on screen.' },
      { word: 'a', prob: 0.13, rest: 'quick glance at a text turns into missing the whole explanation.' },
      { word: 'most', prob: 0.08, rest: 'people never go back and reorganize the walls of text they typed.' },
    ],
  },
  {
    test: (w) => ['to', 'can', 'will', 'would', 'should', 'could'].includes(w),
    branches: [
      { word: 'stay', prob: 0.27, rest: 'focused when every distraction is sitting one click away from your notes.' },
      { word: 'keep', prob: 0.21, rest: 'up with fast slides without losing track of the bigger argument.' },
      { word: 'capture', prob: 0.16, rest: 'every word on the board while missing the actual point of the lecture.' },
      { word: 'notice', prob: 0.12, rest: 'how much calmer a notebook feels once the screen is closed.' },
      { word: 'ban', prob: 0.08, rest: 'laptops completely, even though some students genuinely rely on them.' },
    ],
  },
  {
    test: (w) => ['laptop', 'laptops', 'screen', 'screens', 'notes', 'typing', 'focus', 'attention'].includes(w),
    branches: [
      { word: 'makes', prob: 0.28, rest: 'it dangerously easy to drift out of a lecture without anyone noticing.' },
      { word: 'often', prob: 0.20, rest: 'turns active listening into mechanical transcription.' },
      { word: 'quietly', prob: 0.15, rest: 'pulls you away from the room one notification at a time.' },
      { word: 'gives', prob: 0.12, rest: 'you cleaner pages at the cost of shallower memory.' },
      { word: 'feels', prob: 0.09, rest: 'efficient right up until you reread the page and remember nothing.' },
    ],
  },
]

const FALLBACK_BRANCHES: Array<{ word: string; prob: number; rest: string }> = [
  { word: 'and', prob: 0.25, rest: 'before you know it, half the lecture has slipped past without leaving a trace.' },
  { word: 'because', prob: 0.20, rest: 'a single open browser tab pulls your attention away from the room.' },
  { word: 'which', prob: 0.16, rest: 'makes it much harder to remember the core argument when exam week hits.' },
  { word: 'without', prob: 0.12, rest: 'ever forcing you to decide which ideas actually matter.' },
  { word: 'even', prob: 0.08, rest: 'when you sit down fully intending to pay attention the whole time.' },
]

function normalizeToken(raw: string): string {
  return raw.toLowerCase().replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, '')
}

function makeBranches(
  seedKey: string,
  items: Array<{ word: string; prob: number; rest: string }>
): PredictionBranch[] {
  return items.map((item, idx) => ({
    id: `${seedKey}-b${idx + 1}`,
    word: item.word,
    probability: item.prob,
    restOfSentence: item.rest,
    fullContinuation: item.rest ? `${item.word} ${item.rest}` : item.word,
  }))
}

export const mockTreeEngine: PredictorEngine = {
  mode: 'mock',
  label: 'Draft 1 Wireframe · Simulated LLM',
  async predictNext(fullTextSoFar: string) {
    // Tiny simulated tick so UI transitions feel natural without blocking typing
    await new Promise((r) => setTimeout(r, 45))

    const trimmed = fullTextSoFar.trimEnd()
    const atSentenceStart = trimmed.length === 0 || /[.!?]["']?$/.test(trimmed)
    const rawWords = trimmed.split(/\s+/).filter(Boolean)
    const lastWord = normalizeToken(rawWords[rawWords.length - 1] ?? '')

    const matched = RULES.find((rule) => rule.test(lastWord, trimmed, atSentenceStart))
    const chosen = matched ? matched.branches : FALLBACK_BRANCHES
    const branches = makeBranches(`mock-${rawWords.length}-${lastWord || 'start'}`, chosen)

    return {
      branches,
      scoreWord(word: string) {
        const norm = normalizeToken(word)
        const hit = branches.find((b) => normalizeToken(b.word) === norm)
        if (hit) return hit.probability
        // Deterministic low off-script probability between 0.002 and 0.028
        let hash = 0
        for (let i = 0; i < norm.length; i++) hash = (hash * 31 + norm.charCodeAt(i)) % 997
        return 0.002 + (hash % 26) / 1000
      },
    }
  },
}

/**
 * One-click example walkthrough for peer reviewers in Draft 1 so they can immediately see
 * human-typed words, off-script breaks, and a Tab fast-forward chain side by side.
 */
export const SAMPLE_WALKTHROUGH_STEPS: Array<
  | { type: 'human'; word: string }
  | { type: 'fastforward' }
> = [
  { type: 'human', word: 'Honestly,' },
  { type: 'human', word: 'the' },
  { type: 'human', word: 'glow' },
  { type: 'human', word: 'of' },
  { type: 'human', word: 'my' },
  { type: 'human', word: 'laptop' },
  { type: 'fastforward' },
  { type: 'human', word: 'Last' },
  { type: 'human', word: 'Tuesday' },
  { type: 'human', word: 'I' },
  { type: 'fastforward' },
]