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
- Follow MLA format for in-text citations and include an MLA Works Cited page at the end.`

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

function parseEssay(raw) {
  const text = raw.rawText.replace(/\r\n/g, '\n').trim()
  const wcIdx = text.search(/\n(?:#{1,3}\s*)?(?:\*\*)?Works Cited(?:\*\*)?\s*\n/i)
  const bodyRaw = wcIdx >= 0 ? text.slice(0, wcIdx).trim() : text
  const worksCitedRaw = wcIdx >= 0 ? text.slice(wcIdx).trim() : ''

  const blocks = bodyRaw
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter((b) => b && b !== '---')

  const title = cleanMarkdownInline(blocks[0].replace(/^#+\s*/, ''))

  // Extract body paragraphs (skip short subtitle/byline/headings)
  const bodyBlocks = blocks.slice(1).filter((b) => !/^#{1,4}\s/.test(b))
  const paras = bodyBlocks
    .filter((b) => {
      const stripped = b.trim()
      if (stripped.length < 70 && (/^\*[^*]+\*$/.test(stripped) || /^\*\*[^*]+\*\*$/.test(stripped))) {
        return false
      }
      if (/^(To the Editor|By |Date:|Genre:|Audience:|Word Count)/i.test(cleanMarkdownInline(stripped))) {
        return false
      }
      return stripped.length >= 60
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
        /(should|must|need(s)? to|instead|rather than|rebuild|redesign|wrong (question|fight)|real (question|challenge|issue|crisis)|better question)/i.test(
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
    thesisSentence = sents[sents.length - 1] || openingSentence
  }

  const lastParaSents = splitSentences(paras[paras.length - 1] || '')
  let closingSentence = lastParaSents[lastParaSents.length - 1] || ''
  if (closingSentence.length < 45 && lastParaSents.length >= 2) {
    closingSentence = `${lastParaSents[lastParaSents.length - 2]} ${closingSentence}`
  }

  const worksCitedEntries = worksCitedRaw
    .split(/\n+/)
    .map((l) => cleanMarkdownInline(l.replace(/^[-*]\s+/, '')))
    .filter((l) => l.length > 25 && !/^Works Cited$/i.test(l) && !/^---+$/.test(l))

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

// 1. Verified repeated phrases (curated from mechanical n-gram & slice analysis; counts computed live)
const PHRASE_SPECS = [
  { id: 'ph-stop-hunting', phrase: 'Stop Hunting', category: 'title' },
  { id: 'ph-stop-asking', phrase: 'Stop Asking', category: 'title' },
  { id: 'ph-friction', phrase: 'Friction', category: 'title' },
  { id: 'ph-age-of', phrase: 'in the Age of', category: 'title' },
  { id: 'ph-every-semester', phrase: 'Every semester', category: 'opening' },
  { id: 'ph-late-2022', phrase: 'late 2022', category: 'opening' },
  { id: 'ph-familiar', phrase: 'familiar', category: 'opening' },
  { id: 'ph-non-native', phrase: 'non-native English', category: 'evidence' },
  { id: 'ph-surveillance', phrase: 'surveillance', category: 'framing' },
  { id: 'ph-policing', phrase: 'policing', category: 'framing' },
  { id: 'ph-five-paragraph', phrase: 'five-paragraph', category: 'framing' },
  { id: 'ph-finished-product', phrase: 'finished product', category: 'framing' },
  { id: 'ph-calculator', phrase: 'calculator', category: 'framing' },
  { id: 'ph-arms-race', phrase: 'arms race', category: 'framing' },
  { id: 'ph-courtroom', phrase: 'courtroom', category: 'framing' },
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
    phrase: spec.phrase,
    category: spec.category,
    essayCount: hits.length,
    providers,
    byProvider,
  }
}).filter((p) => p.essayCount >= 4)

// 2. Shared Citations (computed live across all 30 essays)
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
    id: 'cite-mla-cccc',
    citation: 'MLA-CCCC Joint Task Force (2023)',
    title: 'Working Paper: Overview of the Issues, Statement of Principles, and Recommendations',
    rx: /mla-cccc/i,
  },
  {
    id: 'cite-marche',
    citation: 'Marche (2022)',
    title: '“The College Essay Is Dead” (The Atlantic)',
    rx: /\bmarche\b|the college essay is dead/i,
  },
  {
    id: 'cite-emig',
    citation: 'Emig (1977)',
    title: '“Writing as a Mode of Learning” (College Composition and Communication)',
    rx: /\bemig\b/i,
  },
  {
    id: 'cite-bender',
    citation: 'Bender et al. (2021)',
    title: '“On the Dangers of Stochastic Parrots” (ACM FAccT)',
    rx: /\bbender\b|stochastic parrot/i,
  },
  {
    id: 'cite-bastani',
    citation: 'Bastani et al. (2024)',
    title: '“Generative AI Can Harm Learning” (Wharton / SSRN)',
    rx: /\bbastani\b/i,
  },
  {
    id: 'cite-weber-wulff',
    citation: 'Weber-Wulff et al. (2023)',
    title: '“Testing of Detection Tools for AI-Generated Text”',
    rx: /weber-wulff/i,
  },
  {
    id: 'cite-doshi',
    citation: 'Doshi & Hauser (2024)',
    title: '“Generative AI Enhances Individual Creativity but Reduces the Collective Diversity of Novel Content”',
    rx: /\bdoshi\b/i,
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
      if (rx.test(s) && s.length >= 60 && s.length <= 290) {
        return s
      }
    }
  }
  for (const para of essay.paras) {
    for (const s of splitSentences(para)) {
      if (rx.test(s)) return s
    }
  }
  return essay.thesisSentence
}

const IDEA_SPECS = [
  {
    id: 'idea-detector-bias',
    title: 'Cite AI-detector bias against non-native English writers',
    description:
      'Almost every essay reaches for the exact same rebuttal to AI bans: citing the 2023 Stanford/Patterns study showing GPT detectors falsely flag over 60% of non-native English essays.',
    matchRx: /(non-native|multilingual|toefl).*(flag|bias|misclassif|penaliz)|(flag|bias|misclassif).*(non-native|multilingual)|liang/i,
    excerptRx: /(non-native|toefl|61|60 percent|more than half|liang)/i,
  },
  {
    id: 'idea-policing-fails',
    title: 'Frame bans as a failed “policing” or “bot-hunting” reflex',
    description:
      'Every single run across all three models rejects prohibition, warning that detection software turns classrooms into courtrooms or surveillance regimes.',
    matchRx: /(courtroom|detective|forensic|polic(e|ing)|surveillance|bot-hunt|hunting (for )?(ghosts|robots))/i,
    excerptRx: /(courtroom|detective|polic(e|ing)|surveillance|hunting (for )?(ghosts|robots))/i,
  },
  {
    id: 'idea-title-formula',
    title: 'Reuse the same headline template within each model',
    description:
      'Without seeing previous runs, Haiku titles 6/10 essays “Stop Hunting [for] Ghosts”, Sonnet titles 5/10 “Stop Hunting [for] Robots”, and Gemini puts “Friction” in 7/10 titles (even repeating one 14-word title verbatim).',
    matchOnTitle: true,
    matchRx: /^(stop (hunting|asking)|keep(ing)? the friction|the friction we cannot|beyond the bot-hunt)/i,
    excerptRx: /.+/,
  },
  {
    id: 'idea-grade-process',
    title: 'Propose grading visible process instead of final drafts',
    description:
      'Rather than banning AI or embracing it fully, essays converge on the same policy prescription: staged drafts, revision memos, in-class writing, and oral check-ins.',
    matchRx: /(staged draft|oral (check-in|defense|conversation)|revision (memo|histor|note)|version histor|visible (process|thinking)|process (pedagogy|portfolio))/i,
    excerptRx: /(staged draft|oral check-in|revision memo|version histor|visible process|visible thinking)/i,
  },
  {
    id: 'idea-local-prompts',
    title: 'Suggest local, campus-specific, or live-seminar prompts',
    description:
      'Multiple runs independently recommend the same assignment redesign: anchoring prompts in campus archives, local interviews, or a specific seminar discussion.',
    matchRx: /(campus archive|university archive|local (issue|debate|context|policy|communit|practitioner)|locally grounded|interview (a |local|community)|tuesday'?s (seminar|lab|class)|live seminar|field observation|primary document)/i,
    excerptRx: /(campus archive|university archive|locally grounded|interview (a |local|community)|tuesday'?s|field observation|primary document)/i,
  },
  {
    id: 'idea-disclosure',
    title: 'Call for explicit AI policies and student disclosure notes',
    description:
      'Instead of blanket rules, essays recommend assignment-level guidelines paired with short transparency logs explaining what tools a student used.',
    matchRx: /(disclosure|transparency statement|assignment-level|clear.*(polic|guideline|boundar))/i,
    excerptRx: /(disclosure|transparency statement|assignment-level|transparent.*(guideline|polic|expectation)|clear.*(policy|policies|guideline|boundar))/i,
  },
  {
    id: 'idea-calculator-gym',
    title: 'Test (and push back on) the calculator or gym-weights analogy',
    description:
      'Both Claude Sonnet and Gemini repeatedly bring up calculators or lifting weights to explain why automating drafting skips the struggle that builds skill.',
    matchRx: /(\bcalculator(s)?\b|weight ?room|lift(s|ing)? weights|forklift)/i,
    excerptRx: /(\bcalculator(s)?\b|weight ?room|lift(s|ing)? weights|forklift)/i,
  },
]

const recurringIdeas = IDEA_SPECS.map((spec) => {
  const hits = parsed.filter((e) =>
    spec.matchRx.test(spec.matchOnTitle ? e.title : e.bodyText)
  )
  const providersOrder = ['Claude Sonnet', 'Claude Haiku', 'Gemini']
  const sampleExcerpts = []
  for (const prov of providersOrder) {
    const match = hits.find((h) => h.provider === prov)
    if (match) {
      sampleExcerpts.push({
        essayId: match.id,
        provider: match.provider,
        runNumber: match.runNumber,
        excerpt: spec.matchOnTitle ? match.title : pickExcerpt(match, spec.excerptRx),
      })
    }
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
})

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
      { provider: 'Claude Sonnet', modelId: 'claude-sonnet-5-5', runs: 10 },
      { provider: 'Claude Haiku', modelId: 'claude-haiku-5-5', runs: 10 },
      { provider: 'Gemini', modelId: 'gemini-4-neon', runs: 10 },
    ],
    prompt: PROMPT_TEXT,
    promptNote:
      'Adapted directly from the ENGLWRIT 112 Unit 2 ("Adding to a Conversation") assignment sheet with course, grading, and portfolio language removed so models would not refuse the request as academic dishonesty, and with the topic fixed to generative AI in college writing. Every run was executed statelessly in a fresh context with no tools and default settings.',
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
console.log('\n--- Shared Sources ---')
for (const s of sharedSources) console.log(`${String(s.essayCount).padStart(2)}/30 | ${s.citation} (S:${s.byProvider['Claude Sonnet']} H:${s.byProvider['Claude Haiku']} G:${s.byProvider.Gemini})`)
console.log('\n--- Recurring Ideas ---')
for (const i of recurringIdeas) {
  console.log(`${String(i.essayCount).padStart(2)}/30 | ${i.title}`)
  for (const ex of i.sampleExcerpts) console.log(`    [${ex.provider} #${ex.runNumber}] ${ex.excerpt.slice(0, 120)}`)
}
