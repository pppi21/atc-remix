import type { CitationEntry, ProseSlotData } from '../types/project'

export const SITE_META = {
  workingTitle: 'Fast-Forward',
  subtitle: 'What you hand over when you let AI write for you',
  author: 'Leo Rodarte',
  course: 'ENGLWRIT 112 · UMass Amherst · Fall 2026',
  targetTotalWords: 1050,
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
    targetWords: 112,
    simplePlaceholder: 'An opening introduction about why letting AI write feels tempting and what this page asks readers to test will go here.',
    purposeNote: 'Speak directly to UMass first- and second-year students—not professors.',
    promptBullets: [
      'Open with the "writing without AI feels like doing long division with a calculator sitting right there" admission from your ATC essay, rewritten peer-to-peer for students.',
      'Validate why using AI feels rational when deadlines stack up (no lecturing or scolding).',
      'Pivot to the core question this site lets them test themselves: what do you actually lose when you hit fast-forward?',
    ],
    draftText:
      "Many students now describe writing without AI the way they would describe doing long division with a calculator sitting right there: slow, inefficient, a waste of time. Part of that feeling is accurate. AI does save time. But the time it saves is the time in which writing teaches anything, and because most students lean on the same few models, their essays are starting to sound alike. At UMass Amherst, where the campus default is no generative AI unless the instructor permits it, some instructors who assign writing have responded with a ban. They are right about the harm of using AI to complete assignments. A ban just isn't what stops it.",
  },
  piece2Setup: {
    id: 'piece2Setup',
    sectionLabel: 'Section 2 · Introducing the Decision Tree',
    heading: 'Writing as a Decision Tree',
    targetWords: 165,
    simplePlaceholder: 'A brief explanation of writing as a decision tree and how the live next-word prediction demo below works will go here.',
    purposeNote: 'Bridge from your ATC essay’s decision-tree & "fast-forward" metaphor into the live demo.',
    promptBullets: [
      'Explain writing as a decision tree where every word narrows what comes next—and how letting AI finish a sentence "fast-forwards" you past dozens of choices at once.',
      'Spell out "large language model (LLM)" once for non-technical readers.',
      'Add a 1–2 sentence honest note: the demo below runs a tiny local model in your browser—not full ChatGPT—but it predicts your next words using the exact same probability mechanics.',
    ],
    draftText: `Think of writing an essay as a massive decision tree that starts branching the second you write. Every word is picked from a pool of thousands, some with a higher chance of being chosen than others. Every human writer weighs those choices differently, while an AI model weighs them almost the same every time it gets the same input. Without AI, almost every decision has to be made by a human, which is why human writing is often so distinct, especially when the writer is younger and their brain isn't trained on a fixed academic writing style. When AI is used to write even a single paragraph about a topic, thousands of decisions about word choice, sentence structure, and cadence are handed over to the model. It essentially fast-forwards the essay further down the decision tree, losing the learning you experience by making those decisions for yourself.

Try it below: type a few sentences yourself, or press Tab to let a small local large language model (LLM) fast-forward ahead.`,
  },
  bridgeLearning: {
    id: 'bridgeLearning',
    sectionLabel: 'Section 3 · What Fast-Forwarding Actually Costs',
    heading: 'How Fast-Forwarding Affects Learning',
    targetWords: 130,
    simplePlaceholder: 'A discussion of what fast-forwarding skips in the writing process and what the research says about learning and originality will go here.',
    purposeNote: 'Unpack what the reader just saw in the tree and tie in the research.',
    promptBullets: [
      'Connect the skipped nodes in Piece 2 to Fan et al. (2025) on "metacognitive laziness": students who revised with ChatGPT got higher scores on that draft, yet learned no more and did no better on a new topic.',
      'Bring in Padmakumar & He (2024): essays co-written with an instruction-tuned model became significantly more alike, mainly because of the model-contributed text—not the students’ own sentences.',
      'Set up Piece 1: that demo was just one small model finishing your sentences. What happens when thirty essays come straight from the big models students actually use?',
    ],
    draftText:
      'Sameness would only be a style problem if students were still making the decisions. The evidence suggests they don’t though. In a randomized experiment with 117 university students, Yizhou Fan and colleagues found that students who revised essays with ChatGPT raised their scores more than students helped by a human writing expert, yet learned no more and did no better applying the material to a new topic (Fan et al. 507). Their revising revolved around the chatbot, with fewer of the self-checking moves, like rereading the task and evaluating their own draft, that the other groups made. The authors call this “metacognitive laziness” (506). A student who fast-forwards past thousands of decisions does not learn from them. Without AI, you are likely to struggle with those decisions or make bad ones, simply from being out of practice.',
  },
  piece1Setup: {
    id: 'piece1Setup',
    sectionLabel: 'Section 4 · Framing the 30-Essay Experiment',
    heading: 'Thirty Essays from the Same Prompt',
    targetWords: 130,
    simplePlaceholder: 'An introduction to the 30-essay AI convergence experiment will go here.',
    purposeNote: 'Briefly explain the Piece 1 method before the student explores the 30 essays.',
    promptBullets: [
      'Explain that you gave a reworded version of your own ENGLWRIT 112 essay prompt to Claude Sonnet 5.5, Claude Haiku 5.5, and Gemini 4 Hydrogen 10 times each (30 essays total) in fresh incognito/temporary consumer web chats with no reading list supplied.',
      'Point out what to look for below: titles, openings, cited studies, and whole arguments that repeat across many runs, even across different models.',
    ],
    draftText: `AI allows students to fast-forward as far as they want in the writing process, and that fast-forward almost always takes a similar path in the grand scope of things, with variance coming from the actual prompt. Since it's the same model generating text over and over, the output converges on the same word choices and arguments, the way a human writer's style carries across genres and essay prompts. It's like every student has the same ghostwriter. AI is the ultimate accelerant of that sameness.

To test this on the models students actually use, I gave the same college writing prompt to Claude Sonnet 5.5, Claude Haiku 5.5, and Gemini 4 Hydrogen ten times each in fresh incognito or temporary chats. Browse the thirty essays below.`,
  },
  closingTakeaway: {
    id: 'closingTakeaway',
    sectionLabel: 'Section 5 · What You Keep When You Choose',
    heading: 'Research, Bans, and Using AI to Learn',
    targetWords: 510,
    simplePlaceholder: 'A closing takeaway on deciding when to use AI versus making your own choices on the page will go here.',
    purposeNote: 'Close for students—practical, honest, not a ban speech.',
    promptBullets: [
      'Bring in Doshi & Hauser (2024): AI-assisted stories scored slightly higher individually while the whole stack grew more similar—each draft looks passable while everyone converges toward the same ghostwriter.',
      'Reframe your ATC essay’s "three modes" for fellow students: using AI to learn (explain, question, push back) vs. using it to skip the work vs. writing solo.',
      'End on what stays yours when you write: a grade passes one class, but making your own decisions on the page is how you build judgment you can stand behind without the ghostwriter.',
    ],
    draftText: `The research supports this. In a 2024 experiment, Anil Doshi and Oliver Hauser had 293 people write short stories, some with AI-generated ideas, and asked 600 readers who didn’t know which stories used AI to rate them for novelty and usefulness. The AI-assisted stories were rated somewhat more creative, but they also drifted toward one another: with a single AI idea, stories grew more similar to the rest of their group by about a tenth of the entire range of similarity among stories written without AI (Doshi and Hauser 4). The writers who gained most were the least creative ones: with five AI ideas, their novelty rose 10.7 percent and their usefulness 11.5 percent (4). The ghostwriter does help weaker students on any one assignment. The cost appears across the whole stack: each story improves while the set of stories converges. In a 2024 experiment where 38 writers drafted argumentative essays with and without an AI model, computer scientists Vishakh Padmakumar and He He found the same pattern. Essays co-written with an instruction-tuned language model were significantly more alike (Padmakumar and He 5), and the sameness came mainly from the text the model contributed, not from the writers' own sentences (8).

None of this means a ban solves it. In a 2025 article on AI and assessment, researchers Thomas Corbin, Phillip Dawson, and Danny Liu sort responses to AI into “discursive” changes, which tell students what is allowed, and “structural” changes, which alter how the task must be completed. Because AI use cannot be reliably detected, “prohibitions against AI use remain merely discursive,” and compliance becomes “potentially disadvantageous to students who follow the rules” (Corbin et al. 1092). A ban, in other words, is a tax on honesty. The student who obeys it writes more slowly and may earn a lower grade, while the student who ignores it turns in the polished, generic essay. Academic-integrity researcher Guy Curtis also warns that unrestricted AI favors students who can pay for better tools (Curtis 2153–54). He’s right that a $20-a-month subscription is already expensive for many students. And his own point that grades work as “a currency” for jobs and scholarships (2155) is exactly why a ban punishes the honest student.

Most students I know move among three modes: using AI to learn, using it to skip the work, and not using it at all. Using AI to learn involves asking it to explain the work rather than asking it to do the work, so you still make the decisions. A ban treats the two the same, incentivizing using AI to do the work entirely. Even when AI helps you brainstorm or expand an idea, you should be able to explain the decisions in the writing you turn in—walking back up the decision tree: why this thesis, why this evidence, why this order. It also builds a sense of when and where AI writing falls short, which is important to have going into the future. If every student can hire the same ghostwriter, what matters is what the ghostwriter cannot supply: a person who can choose, judge, and stand behind the words.`,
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
