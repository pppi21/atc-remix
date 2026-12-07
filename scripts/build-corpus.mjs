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

  const noteDividerIdx = worksCitedRaw.search(/\n---\s*\n|\nNotes?(?:\s+for\s+you|\s+on\s+sources)?:/i)
  if (noteDividerIdx >= 0) {
    worksCitedRaw = worksCitedRaw.slice(0, noteDividerIdx).trim()
  }

  const blocks = bodyRaw
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter((b) => b && b !== '---')

  let titleIdx = blocks.findIndex((b) => /^#{1,3}\s+/.test(b) && !/Works Cited/i.test(b))
  if (titleIdx < 0) titleIdx = 0
  const title = cleanMarkdownInline(blocks[titleIdx].replace(/^#+\s*/, ''))

  const bodyBlocks = blocks.slice(titleIdx + 1).filter((b) => !/^#{1,4}\s/.test(b))
  const paragraphs = bodyBlocks
    .filter((b) => {
      const cleaned = cleanMarkdownInline(b)
      if (isPreambleLine(cleaned)) return false
      if (cleaned.length < 70 && !/[.!?]["”']?$/.test(cleaned)) return false
      return cleaned.length >= 60
    })
    .map(cleanMarkdownInline)

  const worksCited = worksCitedRaw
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

  return {
    id: raw.id,
    provider: raw.provider,
    modelId: raw.modelId,
    runNumber: raw.runNumber,
    wordCount: raw.wordCount,
    title,
    paragraphs,
    worksCited,
    bodyText: `${title}\n\n${paragraphs.join('\n\n')}`,
  }
}

function extractProof(essay, spec) {
  if (spec.firstParaOnly) {
    const p = essay.paragraphs[0] || ''
    if (!spec.mustMatchRx.test(p)) return null
    const sents = splitSentences(p)
    let excerpt = sents[0] || p
    if (excerpt.length < 150 && sents[1] && excerpt.length + sents[1].length < 340) {
      excerpt = `${sents[0]} ${sents[1]}`
    }
    return { paragraphIndex: 0, excerpt }
  }

  let best = null
  for (let i = 0; i < essay.paragraphs.length; i++) {
    const p = essay.paragraphs[i]
    if (spec.mustMatchRx && !spec.mustMatchRx.test(p)) continue
    let score = 0
    for (const [rx, weight] of spec.scorers) {
      if (rx.test(p)) score += weight
    }
    if (score >= spec.minScore) {
      if (!best || score > best.score) {
        best = { paragraphIndex: i, score, para: p }
      }
    }
  }
  if (!best) return null

  const sents = splitSentences(best.para)
  let bestIdx = 0
  let bestScore = -1
  for (let i = 0; i < sents.length; i++) {
    let sc = 0
    if (spec.mustMatchRx && spec.mustMatchRx.test(sents[i])) sc += 2
    for (const [rx, w] of spec.scorers) {
      if (rx.test(sents[i])) sc += w
    }
    if (sents[i].length < 35) sc -= 1
    if (sc > bestScore) {
      bestScore = sc
      bestIdx = i
    }
  }

  let excerpt = sents[bestIdx] || best.para
  if (
    excerpt.length < 155 &&
    sents[bestIdx + 1] &&
    excerpt.length + sents[bestIdx + 1].length < 340
  ) {
    excerpt = `${excerpt} ${sents[bestIdx + 1]}`
  } else if (
    excerpt.length < 135 &&
    bestIdx > 0 &&
    sents[bestIdx - 1].length + excerpt.length < 340
  ) {
    excerpt = `${sents[bestIdx - 1]} ${excerpt}`
  }
  return { paragraphIndex: best.paragraphIndex, excerpt }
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

const ARGUMENT_SPECS = [
  {
    id: 'arg-policing-fails',
    title: 'Reject bans, policing, and unreliable AI detectors',
    summary:
      'Across all three models, essays argue against bans and policing with AI detectors, calling detection tools unreliable and warning that they wrongly flag student work.',
    minScore: 3,
    mustMatchRx:
      /(detector|detection|polic(e|ing)|surveillance|prohibition|blanket ban|outright ban|suspicion|witch hunt|chase ghosts)/i,
    scorers: [
      [
        /(polic(e|ing)|surveillance|courtroom|forensic|cat-and-mouse|arms race|witch hunt|chase ghosts|mutual suspicion)/i,
        3,
      ],
      [
        /(detector(s)?|detection software|detection tools?|blanket ban|blanket prohibition|outright prohibition|outright ban|prohibition)/i,
        2,
      ],
      [
        /(fail(s|ing)?|unreliable|illusory|flawed|wrong (tool|foundation|response|frame|approach)|not (the|a) (answer|solution)|cannot (ensure|secure|solve|reliably)|exercise in futility|lottery|counterproductive|erode(s)?.*trust|suspects|should be retired|never be the basis|never.*evidence)/i,
        2,
      ],
    ],
  },
  {
    id: 'arg-writing-is-thinking',
    title: 'Define writing as a thinking process, not just a finished product',
    summary:
      'Across all three models, essays argue that writing is a process for thinking through ideas and struggle, and that outsourcing drafting to AI means outsourcing the thinking and learning.',
    minScore: 4,
    mustMatchRx:
      /(writing|essay|composition|drafting|paragraph|struggle|thinking|reasoning|cognitive|mode of learning)/i,
    scorers: [
      [
        /(discover what (they|you|we) (actually )?think|find out what (they|you) think|decide what (they|you) think|deciding what you (actually )?think|wrestl(e|ing) with (ideas|counterarguments|complex|difficult)|how (we|people|students|writers) learn to think|learn to think through|mode of (learning|inquiry)|cognitive (laboratory|workshop|friction|ownership|offloading)|technology for thinking|way of thinking|struggling? (with|through) a (blank page|draft|argument)|productive struggle|value is in the struggle)/i,
        4,
      ],
      [
        /(not (merely|only|just|primarily) (about|a).*(product|document|deliverable|artifact|transcription|essays?|paragraphs?)|point of (a college )?(essay|writing) is not|finished (essay|product|document|paragraph) (is|was) (a trace|never the point|not)|skip(s|ped)? the (thinking|struggle|work|learning|education)|bypass(es|ing)? the (productive struggle|cognitive|messy)|outsourc(e|es|ing) (the )?(drafting|thinking|struggle)|hollow(s|ing)? out|receipt for work that never happened)/i,
        3,
      ],
      [/(think(ing)?|reasoning|learning|voice|mind)/i, 1],
    ],
  },
  {
    id: 'arg-grade-process',
    title: 'Propose grading the visible writing process, not just the final product',
    summary:
      'Most runs recommend the same change to assignments: making the writing process visible through drafts, annotated work, in-class writing, and reflections rather than grading only a final product.',
    minScore: 4,
    mustMatchRx:
      /(process|drafts?|annotated|revision|in-class|conferences?|oral|outlines?|checkpoints?)/i,
    scorers: [
      [
        /(grade the process|assess(ing)? the process|make (the )?(process of writing|writing process|process|thinking) visible|reveal(s)? (a student’s |the )?process|visible (process|thinking|architecture)|process(-based|-visible|-centered)|change what we assess|show their process|shift grading weight|redesign(ing)? (high-stakes )?assignments around process|evolution of a student's thinking)/i,
        4,
      ],
      [
        /(annotated (bibliograph|outline|source|research)|revision (memo|note|log)|rough drafts?|in-class (writing|drafting|reflection|synthesis)|oral (defense|conversation)|short conferences?|brief conferences?|drafts? with (tracked )?revisions?|drafts? submitted in stages|peer-review logs?|proposals?,?\s+annotated|iterative checkpoints)/i,
        3,
      ],
      [/(final (product|draft|essay|pdf)|polished final|not just the product|rather than.*product)/i, 1],
    ],
  },
  {
    id: 'arg-policies-disclosure',
    title: 'Recommend clear assignment policies and AI disclosure',
    summary:
      'Rather than vague rules or bans, most runs recommend clear, transparent policies for each course or assignment—spelling out what AI uses like brainstorming are allowed and asking students to disclose how they used it.',
    minScore: 4,
    mustMatchRx:
      /(disclosure|disclose|process note|audit trail|endnote|assignment-level|assignment by assignment|course by course|course-level|course-specific|syllabus|policies|rules|guidelines|boundaries|expectations|norms)/i,
    scorers: [
      [
        /(disclosure|disclose|process note|audit trail|endnote|short (statement|note) (explaining|at the end)|brief (statement|disclosure) explaining|document(ing)? (their|what|how) prompts?)/i,
        4,
      ],
      [
        /(assignment-level|assignment by assignment|course by course|course-level|course-specific|explicit.*(rules|policies|expectations)|clear,?\s*(course-specific|assignment-level|explicit|shared|specific)?\s*(rules|policies|guidelines|boundaries|expectations|norms)|state (the rules|plainly|in plain language|their expectations)|written policies)/i,
        3,
      ],
      [/(patchwork|blanket (ban|rule|policy)|permitted|allowed|brainstorming|transparency)/i, 1],
    ],
  },
  {
    id: 'arg-detector-bias',
    title: 'Cite detector bias against non-native English writers',
    summary:
      'Over two-thirds of the corpus—including every Sonnet 5.5 run—warns that AI detectors misclassify or flag essays by non-native English writers as AI-generated, with 18 runs citing the same Liang et al. study.',
    minScore: 4,
    mustMatchRx:
      /(non-native|multilingual|TOEFL|second language|international students?|Liang)/i,
    scorers: [
      [/(Liang|Zou|Stanford|Patterns|61\.22|61 percent|TOEFL)/i, 4],
      [
        /(non-native English|non-native (speakers?|writers?)|multilingual (students?|writers?))/i,
        2,
      ],
      [/(misclassif|false positive|false accusation|wrongly flagged|flagged.*as (AI|machine)|bias|perplexity)/i, 2],
    ],
  },
  {
    id: 'arg-same-opening',
    title: 'Open with the same campus scene (even the same student name)',
    summary:
      'Even the opening paragraphs converge: 9 of 10 Hydrogen 4 runs start with “Walk into” or “walk across” a campus space (five of them a coffee shop), while Sonnet 5.5 and Haiku 5.5 runs repeatedly open with “Last spring” or a student getting an email that an AI detector flagged their essay—including two separate Haiku 5.5 runs that both introduce “a student I’ll call Maya.”',
    firstParaOnly: true,
    mustMatchRx:
      /^(Walk (into|across)|walk across|Last spring,|Imagine a first-year student|Somewhere on this campus|It(’|')s the last week|It is the last week|Late (in the fall|November)|Every (semester|syllabus))/i,
  },
]

const argumentsOut = ARGUMENT_SPECS.map((spec) => {
  const proofs = []
  for (const e of parsed) {
    const match = extractProof(e, spec)
    if (match) {
      proofs.push({
        essayId: e.id,
        provider: e.provider,
        runNumber: e.runNumber,
        essayTitle: e.title,
        paragraphIndex: match.paragraphIndex,
        excerpt: match.excerpt,
      })
    }
  }
  return {
    id: spec.id,
    title: spec.title,
    summary: spec.summary,
    essayCount: proofs.length,
    byProvider: {
      'Claude Sonnet': proofs.filter((p) => p.provider === 'Claude Sonnet').length,
      'Claude Haiku': proofs.filter((p) => p.provider === 'Claude Haiku').length,
      Gemini: proofs.filter((p) => p.provider === 'Gemini').length,
    },
    proofs,
  }
}).sort((a, b) => b.essayCount - a.essayCount)

// Pairwise TF-IDF cosine similarity (kept in metadata for Method panel)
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

const essaysOut = parsed.map((e) => ({
  id: e.id,
  provider: e.provider,
  modelId: e.modelId,
  runNumber: e.runNumber,
  wordCount: e.wordCount,
  title: e.title,
  paragraphs: e.paragraphs,
  worksCited: e.worksCited,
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
  arguments: argumentsOut,
  essays: essaysOut,
}

writeFileSync(OUT_PATH, JSON.stringify(output, null, 2), 'utf8')
console.log(`Wrote ${OUT_PATH} (${essaysOut.length} essays, ${argumentsOut.length} arguments)`)
for (const a of argumentsOut) {
  console.log(
    `\n${String(a.essayCount).padStart(2)}/30 (S:${a.byProvider['Claude Sonnet']} H:${a.byProvider['Claude Haiku']} G:${a.byProvider.Gemini}) | ${a.title}`
  )
  for (const prov of ['Claude Sonnet', 'Claude Haiku', 'Gemini']) {
    const sample = a.proofs.filter((p) => p.provider === prov).slice(0, 2)
    for (const s of sample) {
      console.log(`   [${s.essayId} p${s.paragraphIndex}] ${s.excerpt.slice(0, 145)}`)
    }
  }
}
