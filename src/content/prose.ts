import type { CitationEntry, ProseSlotData } from '../types/project'

export const SITE_META = {
  workingTitle: 'Fast-Forward',
  subtitle: 'What you hand over when you let AI write for you',
  author: 'Leo Rodarte',
  course: 'ENGLWRIT 112 · UMass Amherst · Fall 2026',
  targetTotalWords: 800,
}

/**
 * Starter paragraph for Piece 2 (Topic locked by Leo: laptops & divided attention in college lecture halls).
 * Written as neutral seed prose so any first- or second-year student can continue immediately.
 */
export const PIECE_2_STARTER = {
  topicLabel: 'Starter Essay · Laptops in College Lectures',
  text: 'Walk into any two-hundred-person lecture hall at UMass and count the open laptop screens. Half of them have slides or Google Docs pulled up, and the other half are split between group chats, Canvas tabs, and whatever else happens to blink first. Professors keep debating whether to ban devices altogether, yet almost everyone brings a laptop anyway because typing feels faster than writing by hand.',
  promptHint:
    'Continue the essay with 2–4 sentences of your own—or press Tab whenever you want the AI to fast-forward the rest of your sentence.',
}

/**
 * All ~800 words of written prose live here.
 * Leave `draftText` empty to view the Draft 1 wireframe slot card + live word target.
 * As you write into `draftText`, each slot switches seamlessly into finished editorial prose.
 */
export const PROSE_SLOTS: Record<string, ProseSlotData> = {
  heroHook: {
    id: 'heroHook',
    sectionLabel: 'Section 1 · Opening Hook',
    targetWords: 140,
    simplePlaceholder: 'An opening introduction about why letting AI write feels tempting and what this page asks readers to test will go here.',
    purposeNote: 'Speak directly to UMass first- and second-year students—not professors.',
    promptBullets: [
      'Open with the "writing without AI feels like doing long division with a calculator sitting right there" admission from your ATC essay, rewritten peer-to-peer for students.',
      'Validate why using AI feels rational when deadlines stack up (no lecturing or scolding).',
      'Pivot to the core question this site lets them test themselves: what do you actually lose when you hit fast-forward?',
    ],
    draftText: '',
  },
  piece2Setup: {
    id: 'piece2Setup',
    sectionLabel: 'Section 2 · Introducing the Decision Tree',
    heading: 'Every word is a fork in the road',
    targetWords: 110,
    simplePlaceholder: 'A brief explanation of writing as a decision tree and how the live next-word prediction demo below works will go here.',
    purposeNote: 'Bridge from your ATC essay’s decision-tree & "fast-forward" metaphor into the live demo.',
    promptBullets: [
      'Explain writing as a decision tree where every word narrows what comes next—and how letting AI finish a sentence "fast-forwards" you past dozens of choices at once.',
      'Spell out "large language model (LLM)" once for non-technical readers.',
      'Add a 1–2 sentence honest note: the demo below runs a tiny local model in your browser—not full ChatGPT—but it predicts your next words using the exact same probability mechanics.',
    ],
    draftText: '',
  },
  bridgeLearning: {
    id: 'bridgeLearning',
    sectionLabel: 'Section 3 · What Fast-Forwarding Actually Costs',
    heading: 'The work you skip is the part that teaches',
    targetWords: 190,
    simplePlaceholder: 'A discussion of what fast-forwarding skips in the writing process and what the research says about learning and originality will go here.',
    purposeNote: 'Unpack what the reader just saw in the tree and tie in the research.',
    promptBullets: [
      'Connect the skipped nodes in Piece 2 to Fan et al. (2025) on "metacognitive laziness": students who revised with ChatGPT got higher scores on that draft, yet learned no more and did no better on a new topic.',
      'Bring in Padmakumar & He (2024): essays co-written with an instruction-tuned model became significantly more alike, mainly because of the model-contributed text—not the students’ own sentences.',
      'Set up Piece 1: that demo was just one small model finishing your sentences. What happens when thirty essays come straight from the big models students actually use?',
    ],
    draftText: '',
  },
  piece1Setup: {
    id: 'piece1Setup',
    sectionLabel: 'Section 4 · Framing the 30-Essay Experiment',
    heading: 'Thirty runs, one ghostwriter',
    targetWords: 100,
    simplePlaceholder: 'An introduction to the 30-essay AI convergence experiment will go here.',
    purposeNote: 'Briefly explain the Piece 1 method before the student explores the 30 essays.',
    promptBullets: [
      'Explain that you gave a reworded version of your own ENGLWRIT 112 essay prompt to Claude Sonnet 5.5, Claude Haiku 5.5, and Gemini 4 Hydrogen 10 times each (30 essays total) in fresh incognito/temporary consumer web chats with no reading list supplied.',
      'Point out what to look for below: titles, openings, cited studies, and whole arguments that repeat across many runs, even across different models.',
    ],
    draftText: '',
  },
  closingTakeaway: {
    id: 'closingTakeaway',
    sectionLabel: 'Section 5 · What You Keep When You Choose',
    heading: 'Owning the decisions anyway',
    targetWords: 260,
    simplePlaceholder: 'A closing takeaway on deciding when to use AI versus making your own choices on the page will go here.',
    purposeNote: 'Close for students—practical, honest, not a ban speech.',
    promptBullets: [
      'Bring in Doshi & Hauser (2024): AI-assisted stories scored slightly higher individually while the whole stack grew more similar—each draft looks passable while everyone converges toward the same ghostwriter.',
      'Reframe your ATC essay’s "three modes" for fellow students: using AI to learn (explain, question, push back) vs. using it to skip the work vs. writing solo.',
      'End on what stays yours when you write: a grade passes one class, but making your own decisions on the page is how you build judgment you can stand behind without the ghostwriter.',
    ],
    draftText: '',
  },
}

export const WORKS_CITED: CitationEntry[] = [
  {
    id: 'corbin-2025',
    shortLabel: 'Corbin et al. 2025',
    mlaHtml:
      'Corbin, Thomas, et al. “Talk Is Cheap: Why Structural Assessment Changes Are Needed for a Time of GenAI.” <em>Assessment &amp; Evaluation in Higher Education</em>, vol. 50, no. 7, 2025, pp. 1087–97.',
    url: 'https://doi.org/10.1080/02602938.2025.2503964',
  },
  {
    id: 'curtis-2025',
    shortLabel: 'Curtis 2025',
    mlaHtml:
      'Curtis, Guy J. “The Two-Lane Road to Hell Is Paved with Good Intentions: Why an All-or-None Approach to Generative AI, Integrity, and Assessment Is Insupportable.” <em>Higher Education Research &amp; Development</em>, vol. 44, no. 8, 2025, pp. 2151–58.',
    url: 'https://doi.org/10.1080/07294360.2025.2476516',
  },
  {
    id: 'doshi-2024',
    shortLabel: 'Doshi & Hauser 2024',
    mlaHtml:
      'Doshi, Anil R., and Oliver P. Hauser. “Generative AI Enhances Individual Creativity but Reduces the Collective Diversity of Novel Content.” <em>Science Advances</em>, vol. 10, no. 28, 2024, eadn5290.',
    url: 'https://doi.org/10.1126/sciadv.adn5290',
  },
  {
    id: 'fan-2025',
    shortLabel: 'Fan et al. 2025',
    mlaHtml:
      'Fan, Yizhou, et al. “Beware of Metacognitive Laziness: Effects of Generative Artificial Intelligence on Learning Motivation, Processes, and Performance.” <em>British Journal of Educational Technology</em>, vol. 56, no. 2, 2025, pp. 489–530.',
    url: 'https://doi.org/10.1111/bjet.13544',
  },
  {
    id: 'padmakumar-2024',
    shortLabel: 'Padmakumar & He 2024',
    mlaHtml:
      'Padmakumar, Vishakh, and He He. “Does Writing with Language Models Reduce Content Diversity?” <em>The Twelfth International Conference on Learning Representations (ICLR 2024)</em>, 2024.',
    url: 'https://openreview.net/forum?id=Feiz5HtCD0',
  },
]

export function countWords(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).filter(Boolean).length
}
