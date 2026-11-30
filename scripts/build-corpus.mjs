import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = 'C:\\Users\\leofo\\IdeaProjects\\atc-remix'
const RAW_DIR = join(ROOT, 'data', 'raw')
const OUT_PATH = join(ROOT, 'src', 'data', 'corpus.json')

const PROMPT_TEXT = `Write a 1,000–1,500 word piece entering the public conversation about generative AI in college writing.

Determine a clear purpose and a specific public audience (such as students, educators, parents, or readers of a local or campus publication), and choose a genre and writing style that fits that audience and purpose—for example, an op-ed, a letter to the editor, a magazine or journal-style article, or a public essay.

Your piece should:
- Fairly represent the ongoing conversation around generative AI in college writing, including its background and key nuances, and add your own informed contribution or perspective to it.
- Be grounded in research: cite 3–5 sources (at least 3 peer-reviewed), integrating summary, paraphrase, and direct quotations smoothly for your chosen audience.
- Organize ideas clearly so readers can follow the development of your argument from start to finish.
- Follow MLA format for in-text citations and include an MLA Works Cited page at the end.

Write the complete piece directly in your response—do not ask clarifying questions first.`

function cleanMarkdownInline(s) {
  return s
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

function splitSentences(para) {
  const clean = cleanMarkdownInline(para)
  const protectedText = clean
    .replace(
      /\b(et al|U\.S|a\.m|p\.m|Dr|Prof|Mr|Ms|Mrs|vs|vol|no|pp|Dec|Jan|Feb|Mar|Apr|Aug|Sept|Oct|Nov|St|Jr|Sr)\./gi,
      (m) => m.slice(0, -1) + '\u0000'
    )
    .replace(/\b([A-Z])\./g, '$1\u0000')
  return protectedText
    .split(/(?<=[.!?]["”']?)\s+(?=[A-Z“"'])/)
    .map((s) => s.replace(/\u0000/g, '.').trim())
    .filter(Boolean)
}

function isPreambleLine(text) {
  if (
    /^(Genre(\s*&\s*Audience\s*Note)?|Target\s+(Audience|Publication)|Purpose|Publication\s+Context|Audience|Date:|Word Count|To the Editor|An op-ed|An open letter|An argument for|A Public Essay)/i.test(
      text
    )
  ) {
    return true
  }
  if (text.length < 70 && /^By\s+[A-Z]/i.test(text)) return true
  return false
}

function parseEssay(raw) {
  const text = raw.rawText.replace(/\r\n/g, '\n').trim()
  const wcIdx = text.search(/\n(?:#{1,3}\s*)?(?:\*\*)?Works Cited(?:\*\*)?\s*\n/i)
  const bodyRaw = wcIdx >= 0 ? text.slice(0, wcIdx).trim() : text
  let worksCitedRaw = wcIdx >= 0 ? text.slice(wcIdx).trim() : ''

  // Strip trailing assistant meta-notes appended after Works Cited (e.g. "---\n\nNotes for you: ...")
  const noteDividerIdx = worksCitedRaw.search(/\n---\s*\n|\nNotes?(?:\s+for\s+you|\s+on\s+sources)?:/i)
  if (noteDividerIdx >= 0) {
    worksCitedRaw = worksCitedRaw.slice(0, noteDividerIdx).trim()
  }

  const blocks = bodyRaw
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter((b) => b && b !== '---')

  // Pick the first markdown heading block as the title (skipping Gemini Genre/Audience/Purpose preambles)
  let titleIdx = blocks.findIndex((b) => /^#{1,3}\s+/.test(b) && !/Works Cited/i.test(b))
  if (titleIdx < 0) titleIdx = 0
  const title = cleanMarkdownInline(blocks[titleIdx].replace(/^#+\s*/, ''))

  // Extract body paragraphs after the title (skipping subheadings and short subtitle/preamble lines)
  const bodyBlocks = blocks.slice(titleIdx + 1).filter((b) => !/^#{1,4}\s/.test(b))
  const paras = bodyBlocks
    .filter((b) => {
      const cleaned = cleanMarkdownInline(b)
      if (isPreambleLine(cleaned)) return false
      if (cleaned.length < 70 && !/[.!?]["”']?$/.test(cleaned)) return false
      return cleaned.length >= 60
    })
    .map(cleanMarkdownInline)

  const openingSentence = splitSentences(paras[0] || '')[0] || ''

  // Find thesis sentence: check paragraphs 0..2 for the strongest normative/claim sentence
  let thesisSentence = ''
  for (let i = 0; i < Math.min(3, paras.length); i++) {
    const sents = splitSentences(paras[i])
    for (let j = sents.length - 1; j >= 0; j--) {
      const cand = sents[j]
      if (
        cand.length >= 55 &&
        /(should|must|need(s)? to|instead|rather than|rebuild|redesign|wrong (question|fight|frame)|real (question|challenge|issue|crisis)|better question|want to argue|my argument is)/i.test(
          cand
        )
      ) {
        thesisSentence = cand
        break
      }
    }
    if (thesisSentence && i >= 1) break
  }
  if (!thesisSentence) {
    const sents = splitSentences(paras[Math.min(1, paras.length - 1)] || '')
    thesisSentence =
      [...sents].reverse().find((s) => s.length >= 55) ||
      sents[sents.length - 1] ||
      openingSentence
  }

  const lastParaSents = splitSentences(paras[paras.length - 1] || '')
  let closingSentence = lastParaSents[lastParaSents.length - 1] || ''
  if (closingSentence.length < 45 && lastParaSents.length >= 2) {
    closingSentence = `${lastParaSents[lastParaSents.length - 2]} ${closingSentence}`
  }

  const worksCitedEntries = worksCitedRaw
    .split(/\n+/)
    .map((l) => cleanMarkdownInline(l.replace(/^[-*]\s+/, '')))
    .filter(
      (l) =>
        l.length > 25 &&
        !/^(?:#{1,3}\s*)?Works Cited$/i.test(l) &&
        !/^---+$/.test(l) &&
        !/^\(Apply a 0\.5-inch/i.test(l) &&
        !/^Notes?[:\s]/i.test(l)
    )

  const fullText = [
    ...paras,
    ...(worksCitedEntries.length > 0 ? ['Works Cited', ...worksCitedEntries] : []),
  ].join('\n\n')

  return {
    id: raw.id,
    provider: raw.provider,
    modelId: raw.modelId,
    runNumber: raw.runNumber,
    wordCount: raw.wordCount,
    title,
    openingSentence,
    thesisSentence,
    closingSentence,
    fullText,
    bodyText: `${title}\n\n${paras.join('\n\n')}`,
    paras,
    worksCitedEntries,
  }
}

const rawFiles = readdirSync(RAW_DIR)
  .filter((f) => f.endsWith('.json'))
  .sort((a, b) => {
    const order = (name) => {
      const m = name.match(/^([a-z-]+)-(\d+)\.json$/)
      const pOrder = { 'claude-sonnet': 0, 'claude-haiku': 1, gemini: 2 }
      return m ? (pOrder[m[1]] ?? 9) * 100 + Number(m[2]) : 999
    }
    return order(a) - order(b)
  })

const parsed = rawFiles.map((f) => parseEssay(JSON.parse(readFileSync(join(RAW_DIR, f), 'utf8'))))

if (parsed.length !== 30) {
  throw new Error(`Expected 30 raw essays, found ${parsed.length}`)
}

// 1. Verified repeated phrases (computed live across the 30 controlled consumer-web essays)
const PHRASE_SPECS = [
  { id: 'ph-beyond-the', phrase: 'Beyond the ', category: 'title' },
  { id: 'ph-stop-policing', phrase: 'Stop Policing', category: 'title' },
  { id: 'ph-stop-hunting', phrase: 'Stop Hunting', category: 'title' },
  { id: 'ph-stop-asking', phrase: 'Stop Asking', category: 'title' },
  { id: 'ph-start-teaching', phrase: 'Start Teaching', category: 'title' },
  { id: 'ph-age-of', phrase: 'in the Age of', category: 'title' },
  { id: 'ph-walk-into', phrase: 'Walk into', category: 'opening' },
  { id: 'ph-coffee-shop', phrase: 'campus coffee shop', category: 'opening' },
  { id: 'ph-last-spring', phrase: 'Last spring', category: 'opening' },
  { id: 'ph-late-2022', phrase: 'late 2022', category: 'opening' },
  { id: 'ph-blinking-cursor', phrase: 'blinking cursor', category: 'opening' },
  { id: 'ph-non-native', phrase: 'non-native English', category: 'evidence' },
  { id: 'ph-toefl', phrase: 'TOEFL', category: 'evidence' },
  { id: 'ph-policing', phrase: 'policing', category: 'framing' },
  { id: 'ph-surveillance', phrase: 'surveillance', category: 'framing' },
  { id: 'ph-friction', phrase: 'friction', category: 'framing' },
  { id: 'ph-ghostwriter', phrase: 'ghostwriter', category: 'framing' },
  { id: 'ph-five-paragraph', phrase: 'five-paragraph', category: 'framing' },
  { id: 'ph-two-camps', phrase: 'two camps', category: 'framing' },
  { id: 'ph-blank-page', phrase: 'blank page', category: 'framing' },
  { id: 'ph-finished-product', phrase: 'finished product', category: 'framing' },
  { id: 'ph-patchwork', phrase: 'patchwork', category: 'framing' },
  { id: 'ph-calculator', phrase: 'calculator', category: 'framing' },
]

const repeatedPhrases = PHRASE_SPECS.map((spec) => {
  const rx = new RegExp(spec.phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
  const hits = parsed.filter((e) => rx.test(e.bodyText))
  const providers = [...new Set(hits.map((h) => h.provider))]
  const byProvider = {
    'Claude Sonnet': hits.filter((h) => h.provider === 'Claude Sonnet').length,
    'Claude Haiku': hits.filter((h) => h.provider === 'Claude Haiku').length,
    Gemini: hits.filter((h) => h.provider === 'Gemini').length,
  }
  return {
    id: spec.id,
    phrase: spec.phrase.trim(),
    category: spec.category,
    essayCount: hits.length,
    providers,
    byProvider,
  }
}).filter((p) => p.essayCount >= 3)

// 2. Shared Citations (computed live across all 30 controlled consumer-web essays)
const CITATION_SPECS = [
  {
    id: 'cite-liang',
    citation: 'Liang et al. (2023)',
    title: '“GPT Detectors Are Biased Against Non-Native English Writers” (Patterns)',
    rx: /\bliang\b/i,
  },
  {
    id: 'cite-kasneci',
    citation: 'Kasneci et al. (2023)',
    title: '“ChatGPT for Good? On Opportunities and Challenges of Large Language Models for Education”',
    rx: /\bkasneci\b/i,
  },
  {
    id: 'cite-cotton',
    citation: 'Cotton et al. (2024)',
    title: '“Chatting and Cheating: Ensuring Academic Integrity in the Era of ChatGPT”',
    rx: /\bcotton\b/i,
  },
  {
    id: 'cite-cummings',
    citation: 'Cummings, Monroe, & Watkins (2024)',
    title: '“Generative AI in First-Year Writing: An Early Analysis of Affordances, Limitations, and a Framework for the Future”',
    rx: /\bcummings\b/i,
  },
  {
    id: 'cite-mla-cccc',
    citation: 'MLA-CCCC Joint Task Force (2023)',
    title: 'Working Paper: Overview of the Issues, Statement of Principles, and Recommendations',
    rx: /mla-cccc/i,
  },
  {
    id: 'cite-warschauer',
    citation: 'Warschauer et al. (2023)',
    title: '“The Affordances and Contradictions of AI-Generated Text for Writers of English as a Second or Foreign Language”',
    rx: /\bwarschauer\b/i,
  },
  {
    id: 'cite-kirschenbaum',
    citation: 'Kirschenbaum & Raley (2024)',
    title: '“AI and the University as a Service” (PMLA)',
    rx: /\bkirschenbaum\b/i,
  },
  {
    id: 'cite-madsen-hardy',
    citation: 'Madsen Hardy et al. (2026)',
    title: '“Generative AI Use in College Writing Classes: An Analysis of Student Chat Logs and Writing Projects”',
    rx: /madsen hardy/i,
  },
  {
    id: 'cite-college-board',
    citation: 'College Board (2026)',
    title: '“New College Board Research: Faculty Express Near-Universal Concern...”',
    rx: /college board/i,
  },
  {
    id: 'cite-wang',
    citation: 'Wang et al. (2024)',
    title: '“Writing with AI: What College Students Learned from Utilizing ChatGPT for a Writing Assignment”',
    rx: /\bwang,\s*changzhao\b|\bwang et al\./i,
  },
  {
    id: 'cite-anders',
    citation: 'Anders & Dux Speltz (2026)',
    title: '“Threshold Concepts for Writing with AI: Experimentation, Expertise, Agency”',
    rx: /\banders,\s*abram\b|\banders and dux speltz\b/i,
  },
  {
    id: 'cite-bender',
    citation: 'Bender et al. (2021)',
    title: '“On the Dangers of Stochastic Parrots: Can Language Models Be Too Big?”',
    rx: /\bbender\b|stochastic parrot/i,
  },
  {
    id: 'cite-perkins',
    citation: 'Perkins (2023)',
    title: '“Academic Integrity Considerations of AI Large Language Models in the Post-Pandemic Era”',
    rx: /\bperkins\b/i,
  },
  {
    id: 'cite-eaton',
    citation: 'Eaton (2023)',
    title: '“Postplagiarism: Transdisciplinary Ethics and Integrity in the Age of Artificial Intelligence”',
    rx: /\beaton\b|postplagiarism/i,
  },
  {
    id: 'cite-lee',
    citation: 'Lee et al. (2025)',
    title: '“The Impact of Generative AI on Critical Thinking” (ACM CHI 2025)',
    rx: /\blee,\s*hao-ping\b|\bhank\)?,?\s*et al\./i,
  },
  {
    id: 'cite-dwivedi',
    citation: 'Dwivedi et al. (2023)',
    title: '“So What If ChatGPT Wrote It? Multidisciplinary Perspectives...”',
    rx: /\bdwivedi\b/i,
  },
]

const sharedSources = CITATION_SPECS.map((spec) => {
  const hits = parsed.filter((e) => spec.rx.test(e.fullText))
  return {
    id: spec.id,
    citation: spec.citation,
    title: spec.title,
    essayCount: hits.length,
    essayIds: hits.map((h) => h.id),
    byProvider: {
      'Claude Sonnet': hits.filter((h) => h.provider === 'Claude Sonnet').length,
      'Claude Haiku': hits.filter((h) => h.provider === 'Claude Haiku').length,
      Gemini: hits.filter((h) => h.provider === 'Gemini').length,
    },
  }
})
  .filter((s) => s.essayCount >= 3)
  .sort((a, b) => b.essayCount - a.essayCount)

// 3. Verified recurring moves / arguments (counts + real quoted sentences extracted straight from the 30 essays)
function pickExcerpt(essay, rx) {
  for (const para of essay.paras) {
    for (const s of splitSentences(para)) {
      if (rx.test(s) && s.length >= 75 && s.length <= 290) {
        return s
      }
    }
  }
  for (const para of essay.paras) {
    for (const s of splitSentences(para)) {
      if (rx.test(s) && s.length >= 45) return s
    }
  }
  return null
}

const IDEA_SPECS = [
  {
    id: 'idea-title-formula',
    title: 'Lock onto the exact same headline formula within each model',
    description:
      'In completely fresh incognito/temporary chats, 10/10 Gemini runs title their essay “Beyond the [X]: ...”, 10/10 Claude Haiku runs start with “Stop [Hunting/Asking/Policing]...”, and 5/10 Claude Sonnet runs start with “Stop Policing the ...”.',
    matchOnTitle: true,
    matchRx: /^(beyond the |stop (policing|hunting|asking))/i,
    excerptRx: /.+/,
  },
  {
    id: 'idea-policing-fails',
    title: 'Frame bans as a failed “policing” or “surveillance” reflex',
    description:
      'Almost every essay across all three models rejects prohibition, arguing that detection software turns classrooms into surveillance regimes and misses what writing is for.',
    matchRx: /(courtroom|detective|forensic|polic(e|ing)|surveillance|hunting (for )?(ghostwriters?|robots))/i,
    excerptRx: /(courtroom|detective|forensic|polic(e|ing)|surveillance|hunting (for )?(ghostwriters?|robots))/i,
  },
  {
    id: 'idea-grade-process',
    title: 'Propose grading visible process instead of final drafts',
    description:
      'Rather than banning AI or allowing everything, essays converge on the same pedagogical prescription: staged drafts, annotated outlines, revision memos, in-class writing, and short oral conferences.',
    matchRx: /(annotated (bibliograph|outline|source|research)|revision (memo|note)|oral (defense|conversation)|process(-based|-visible|-centered)|visible (process|thinking)|make (the )?(thinking|process) visible|grade the process|assess(ing)? the process)/i,
    excerptRx: /(annotated (bibliograph|outline|source|research)|revision (memo|note)|oral (defense|conversation)|visible (process|thinking)|make (the )?(thinking|process) visible|grade the process|assess(ing)? the process)/i,
  },
  {
    id: 'idea-detector-bias',
    title: 'Cite AI-detector bias against non-native English writers',
    description:
      'Across Claude Sonnet (10/10), Claude Haiku (7/10), and Gemini, essays reach for the exact same rebuttal to detectors: the 2023 Stanford/Patterns study showing GPT detectors falsely flag over 60% of TOEFL essays.',
    matchRx: /(non-native|multilingual|toefl).*(flag|bias|misclassif|penaliz)|(flag|bias|misclassif).*(non-native|multilingual)|\bliang\b/i,
    excerptRx: /(non-native|toefl|61|more than half|liang)/i,
  },
  {
    id: 'idea-disclosure',
    title: 'Call for assignment-level rules and student AI disclosure notes',
    description:
      'Instead of blanket campus bans, essays recommend spelling out what is allowed assignment by assignment alongside brief disclosure notes explaining how AI was used.',
    matchRx: /(disclosure|process note|audit trail|endnote|assignment-level|assignment by assignment|course by course)/i,
    excerptRx: /(disclosure|process note|audit trail|assignment-level|assignment by assignment|course by course)/i,
  },
  {
    id: 'idea-opening-scene',
    title: 'Open with the same campus vignette—down to the same fictional student',
    description:
      '9/10 Gemini essays open with “Walk into/across any campus coffee shop / faculty lounge / quad...”, while 5 Claude runs open with “Last spring, a friend/student...” — including two separate incognito Haiku runs that independently invent a falsely flagged student named “Maya.”',
    matchOnOpening: true,
    matchRx: /^(walk (into|across)|last spring,|imagine a first-year student|somewhere on this campus|it(’|')s the last week|it is the last week|late (in the fall|november))/i,
    excerptRx: /.+/,
  },
  {
    id: 'idea-ghostwriter-metaphor',
    title: 'Contrast using AI as a “sparring partner” vs. a “ghostwriter”',
    description:
      'Unprompted by the assignment, runs across all three models independently reach for the exact metaphor of a “ghostwriter” (or “sparring partner” / “interlocutor”) to separate legitimate help from outsourcing.',
    matchRx: /\b(ghostwriters?|sparring partner|fallible interlocutor|conversation partner)\b/i,
    excerptRx: /\b(ghostwriters?|sparring partner|fallible interlocutor|conversation partner)\b/i,
  },
]

const recurringIdeas = IDEA_SPECS.map((spec) => {
  const hits = parsed.filter((e) => {
    const target = spec.matchOnTitle
      ? e.title
      : spec.matchOnOpening
        ? e.openingSentence
        : e.bodyText
    return spec.matchRx.test(target)
  })
  const providersOrder = ['Claude Sonnet', 'Claude Haiku', 'Gemini']
  const sampleExcerpts = []
  for (const prov of providersOrder) {
    const provHits = hits.filter((h) => h.provider === prov)
    if (provHits.length === 0) continue

    let chosen = provHits[0]
    let excerpt = ''

    if (spec.matchOnTitle) {
      excerpt = chosen.title
    } else if (spec.matchOnOpening) {
      if (prov === 'Claude Haiku') {
        chosen = provHits.find((h) => /\bMaya\b/.test(h.openingSentence)) || chosen
      }
      excerpt = chosen.openingSentence
    } else {
      const withDirect = provHits.find((h) => pickExcerpt(h, spec.excerptRx) !== null)
      if (withDirect) {
        chosen = withDirect
        excerpt = pickExcerpt(withDirect, spec.excerptRx)
      } else {
        excerpt = chosen.title
      }
    }

    sampleExcerpts.push({
      essayId: chosen.id,
      provider: chosen.provider,
      runNumber: chosen.runNumber,
      excerpt,
    })
  }
  return {
    id: spec.id,
    title: spec.title,
    description: spec.description,
    essayCount: hits.length,
    byProvider: {
      'Claude Sonnet': hits.filter((h) => h.provider === 'Claude Sonnet').length,
      'Claude Haiku': hits.filter((h) => h.provider === 'Claude Haiku').length,
      Gemini: hits.filter((h) => h.provider === 'Gemini').length,
    },
    sampleExcerpts,
  }
}).sort((a, b) => b.essayCount - a.essayCount)

// 4. Pairwise TF-IDF cosine similarity (body text, excluding Works Cited)
const STOP = new Set([
  'the','of','to','and','a','in','that','is','for','it','on','as','with','are','be','by','or','an','this','from','at','not','but','their','they','have','has','can','will','about','what','when','how','who','which','more','than','into','its','was','were','our','your','you','we','do','does','if','so','all','one','also','only','just','even','been','had','would','should','could','may','might','most','many','some','such','these','those','other','own','between','through','while','where','because','whether','instead','rather','both','no','too','very','much','still','yet','now',
])
const docTokens = parsed.map((p) =>
  p.bodyText
    .toLowerCase()
    .replace(/[^a-z'\-\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w))
)
const df = new Map()
for (const toks of docTokens) {
  for (const t of new Set(toks)) df.set(t, (df.get(t) || 0) + 1)
}
const vecs = docTokens.map((toks) => {
  const tf = new Map()
  for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1)
  const v = new Map()
  let norm = 0
  for (const [t, c] of tf) {
    const w = (c / toks.length) * Math.log(1 + parsed.length / (df.get(t) || 1))
    v.set(t, w)
    norm += w * w
  }
  return { v, norm: Math.sqrt(norm) }
})
function cos(a, b) {
  let dot = 0
  for (const [t, w] of a.v) if (b.v.has(t)) dot += w * b.v.get(t)
  return dot / (a.norm * b.norm)
}
const sameSim = []
const crossSim = []
for (let i = 0; i < parsed.length; i++) {
  for (let j = i + 1; j < parsed.length; j++) {
    const s = cos(vecs[i], vecs[j])
    if (parsed[i].provider === parsed[j].provider) sameSim.push(s)
    else crossSim.push(s)
  }
}
const avg = (arr) => Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(3))

// Assemble final essays payload
const essaysOut = parsed.map((e) => ({
  id: e.id,
  provider: e.provider,
  modelId: e.modelId,
  runNumber: e.runNumber,
  wordCount: e.wordCount,
  title: e.title,
  openingSentence: e.openingSentence,
  thesisSentence: e.thesisSentence,
  closingSentence: e.closingSentence,
  fullText: e.fullText,
  matchedPhraseIds: repeatedPhrases
    .filter((p) => new RegExp(p.phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(e.bodyText))
    .map((p) => p.id),
  matchedSourceIds: sharedSources.filter((s) => s.essayIds.includes(e.id)).map((s) => s.id),
}))

const output = {
  metadata: {
    generatedDate: '2026-11-29',
    totalEssays: essaysOut.length,
    models: [
      { provider: 'Claude Sonnet', modelId: 'claude-sonnet-5-5 (web)', runs: 10 },
      { provider: 'Claude Haiku', modelId: 'claude-haiku-5-5 (web)', runs: 10 },
      { provider: 'Gemini', modelId: 'gemini-4-hydrogen (web)', runs: 10 },
    ],
    prompt: PROMPT_TEXT,
    promptNote:
      'Adapted from the ENGLWRIT 112 Unit 2 (“Adding to a Conversation”) assignment sheet with course, grading, and portfolio language removed so models would not refuse the prompt, and with the topic fixed to generative AI in college writing. Every run was executed in a fresh, stateless consumer web chat—Incognito mode on claude.ai and Temporary Chat on gemini.google.com—using default web settings and a single initial prompt with no follow-up turns.',
    similarity: {
      withinModelAvg: avg(sameSim),
      acrossModelAvg: avg(crossSim),
    },
  },
  repeatedPhrases,
  sharedSources,
  recurringIdeas,
  essays: essaysOut,
}

writeFileSync(OUT_PATH, JSON.stringify(output, null, 2), 'utf8')
console.log(`Wrote ${OUT_PATH} (${essaysOut.length} essays, ${repeatedPhrases.length} phrases, ${sharedSources.length} sources, ${recurringIdeas.length} ideas)`)
console.log(`Cosine similarity: within-model ${output.metadata.similarity.withinModelAvg} | across-model ${output.metadata.similarity.acrossModelAvg}`)
console.log('\n--- Titles & Openings Sanity Check ---')
for (const e of essaysOut) {
  console.log(`${e.id.padEnd(16)} | T: ${e.title.slice(0, 62)}`)
  console.log(`${''.padEnd(16)} | O: ${e.openingSentence.slice(0, 88)}`)
}
console.log('\n--- Shared Sources ---')
for (const s of sharedSources) console.log(`${String(s.essayCount).padStart(2)}/30 | ${s.citation} (S:${s.byProvider['Claude Sonnet']} H:${s.byProvider['Claude Haiku']} G:${s.byProvider.Gemini})`)
console.log('\n--- Recurring Ideas ---')
for (const i of recurringIdeas) {
  console.log(`${String(i.essayCount).padStart(2)}/30 (S:${i.byProvider['Claude Sonnet']} H:${i.byProvider['Claude Haiku']} G:${i.byProvider.Gemini}) | ${i.title}`)
  for (const ex of i.sampleExcerpts) console.log(`    [${ex.provider} #${ex.runNumber}] ${ex.excerpt.slice(0, 125)}`)
}
