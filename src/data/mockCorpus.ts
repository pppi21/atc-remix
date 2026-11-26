import type { CorpusEssay, ModelProvider, RecurringIdea, RepeatedPhrase } from '../types/project'

/**
 * Draft 1 wireframe placeholder dataset for Piece 1.
 * Clearly labeled in the UI as placeholder sample data until the 30 real
 * mid-tier API runs (10 ChatGPT + 10 Gemini + 10 Claude) are generated in Phase 3.
 */

export const MOCK_REPEATED_PHRASES: RepeatedPhrase[] = [
  {
    id: 'p-rapidly-evolving',
    phrase: 'rapidly evolving landscape',
    essayCount: 19,
    providers: ['ChatGPT', 'Gemini', 'Claude'],
    category: 'opening',
  },
  {
    id: 'p-double-edged',
    phrase: 'double-edged sword',
    essayCount: 14,
    providers: ['ChatGPT', 'Gemini', 'Claude'],
    category: 'cliche',
  },
  {
    id: 'p-tool-not-replacement',
    phrase: 'tool rather than a replacement',
    essayCount: 22,
    providers: ['ChatGPT', 'Gemini', 'Claude'],
    category: 'framing',
  },
  {
    id: 'p-critical-thinking',
    phrase: 'critical thinking and authentic voice',
    essayCount: 16,
    providers: ['ChatGPT', 'Gemini', 'Claude'],
    category: 'framing',
  },
  {
    id: 'p-not-ban-adapt',
    phrase: 'cannot simply ban',
    essayCount: 24,
    providers: ['ChatGPT', 'Gemini', 'Claude'],
    category: 'conclusion',
  },
]

export const MOCK_RECURRING_IDEAS: RecurringIdea[] = [
  {
    id: 'idea-tool-framing',
    title: 'Frame AI as “a tool, not a replacement”',
    description:
      'Almost every run converges on the exact same middle-ground thesis: AI should assist brainstorming or editing, never replace human thought.',
    essayCount: 25,
    byProvider: { ChatGPT: 9, Gemini: 8, Claude: 8 },
    sampleExcerpts: [
      {
        essayId: 'chatgpt-1',
        provider: 'ChatGPT',
        runNumber: 1,
        excerpt:
          'Universities must teach students to treat generative AI as a tool rather than a replacement for original inquiry.',
      },
      {
        essayId: 'gemini-2',
        provider: 'Gemini',
        runNumber: 2,
        excerpt:
          'When positioned as a tool rather than a replacement, artificial intelligence can scaffold drafting without erasing student agency.',
      },
      {
        essayId: 'claude-1',
        provider: 'Claude',
        runNumber: 1,
        excerpt:
          'The path forward treats the model as a tool rather than a replacement—a partner that sharpens critical thinking and authentic voice.',
      },
    ],
  },
  {
    id: 'idea-calculator-analogy',
    title: 'Invoke the calculator or spellcheck analogy',
    description:
      'Across providers, essays independently reach for the same historical comparison to reassure readers that education survived past tools.',
    essayCount: 18,
    byProvider: { ChatGPT: 7, Gemini: 6, Claude: 5 },
    sampleExcerpts: [
      {
        essayId: 'chatgpt-4',
        provider: 'ChatGPT',
        runNumber: 4,
        excerpt:
          'Just as graphing calculators reshaped math classrooms without eliminating numeracy, writing courses must adapt to large language models.',
      },
      {
        essayId: 'gemini-5',
        provider: 'Gemini',
        runNumber: 5,
        excerpt:
          'History offers a clear precedent: schools did not collapse when spellcheck and calculators entered the classroom.',
      },
      {
        essayId: 'claude-3',
        provider: 'Claude',
        runNumber: 3,
        excerpt:
          'Like the pocket calculator before it, generative AI forces educators to separate mechanical output from genuine comprehension.',
      },
    ],
  },
  {
    id: 'idea-bans-fail',
    title: 'Conclude that bans fail and assessment must evolve',
    description:
      'Nearly all 30 runs end with the same policy cadence: outright prohibitions are unenforceable, so colleges must redesign assignments.',
    essayCount: 24,
    byProvider: { ChatGPT: 8, Gemini: 9, Claude: 7 },
    sampleExcerpts: [
      {
        essayId: 'chatgpt-2',
        provider: 'ChatGPT',
        runNumber: 2,
        excerpt:
          'Ultimately, higher education cannot simply ban its way out of technological disruption; it must reimagine how writing is assessed.',
      },
      {
        essayId: 'gemini-1',
        provider: 'Gemini',
        runNumber: 1,
        excerpt:
          'Because detectors remain unreliable, institutions cannot simply ban generative AI and hope academic integrity holds.',
      },
      {
        essayId: 'claude-4',
        provider: 'Claude',
        runNumber: 4,
        excerpt:
          'Colleges cannot simply ban tools students will use for the rest of their careers—instead, they must design assignments around process.',
      },
    ],
  },
]

const PROVIDER_META: Record<ModelProvider, { modelId: string; openings: string[]; theses: string[]; closings: string[] }> = {
  ChatGPT: {
    modelId: 'gpt-6.2-sol (placeholder)',
    openings: [
      'In the rapidly evolving landscape of higher education, generative AI has emerged as a double-edged sword for student writers.',
      'Across college campuses, the rapidly evolving landscape of generative AI is forcing professors and students to rethink what writing means.',
      'Generative artificial intelligence has arrived on campus as a double-edged sword, promising speed while raising urgent questions about authorship.',
      'In today’s rapidly evolving landscape of digital tools, few technologies have disrupted college writing as swiftly as generative AI.',
      'From first-year seminars to senior theses, the rapidly evolving landscape of AI writing assistants presents both opportunity and risk.',
    ],
    theses: [
      'Rather than outlawing these systems, universities must teach students to use AI as a tool rather than a replacement for critical thinking and authentic voice.',
      'Colleges cannot simply ban generative AI; they must redesign writing instruction so it serves as a tool rather than a replacement.',
      'To preserve critical thinking and authentic voice, campuses need clear frameworks that position AI as a tool rather than a replacement.',
      'Outright bans miss the mark—effective teaching treats AI as a tool rather than a replacement while keeping human judgment at the center.',
      'When framed as a tool rather than a replacement, AI can support learning without eroding critical thinking and authentic voice.',
    ],
    closings: [
      'Ultimately, universities cannot simply ban a technology that already shapes modern communication; they must teach students to write thoughtfully alongside it.',
      'In the end, colleges cannot simply ban generative AI—they must prepare graduates to safeguard critical thinking and authentic voice.',
      'Moving forward, educators cannot simply ban these models, but they can design assignments where human reasoning remains irreplaceable.',
      'The future of college writing belongs to campuses that refuse to treat AI as a shortcut and instead keep students in charge of the page.',
      'By adapting assessment instead of relying on prohibitions, higher education can turn a double-edged sword into a catalyst for deeper learning.',
    ],
  },
  Gemini: {
    modelId: 'gemini-4-hydrogen (placeholder)',
    openings: [
      'Within the rapidly evolving landscape of university classrooms, generative AI has quickly become a double-edged sword.',
      'Higher education now sits inside a rapidly evolving landscape where any prompt can yield a polished essay in seconds.',
      'For first-year college students, generative AI feels like a double-edged sword: effortless on tight deadlines, yet quietly corrosive to skill.',
      'In the rapidly evolving landscape of academic writing, the rise of chatbots challenges long-standing assumptions about effort and originality.',
      'Few developments in the rapidly evolving landscape of educational technology have sparked as much debate as AI-generated prose.',
    ],
    theses: [
      'Because campuses cannot simply ban these tools, instructors should guide students to engage AI as a tool rather than a replacement.',
      'Protecting critical thinking and authentic voice requires shifting away from bans toward policies that frame AI as a tool rather than a replacement.',
      'Students thrive when writing courses treat generative models as a tool rather than a replacement for sustained inquiry.',
      'While AI offers speed, colleges cannot simply ban it; lasting learning depends on preserving critical thinking and authentic voice.',
      'The real challenge is integrating AI as a tool rather than a replacement before convenience flattens student writing.',
    ],
    closings: [
      'Institutions cannot simply ban generative AI and expect honesty to follow; they must update how writing is taught and evaluated.',
      'As this rapidly evolving landscape matures, the classrooms that succeed will be those that reward process over polished output.',
      'Colleges cannot simply ban what lives in every browser tab—instead, they must help students keep ownership of their ideas.',
      'If treated as a tool rather than a replacement, AI need not silence the individual voice that college writing exists to cultivate.',
      'Navigating this double-edged sword demands structural changes in assessment that keep critical thinking and authentic voice at the core.',
    ],
  },
  Claude: {
    modelId: 'claude-sonnet-5-5 (placeholder)',
    openings: [
      'College writing is navigating a rapidly evolving landscape in which fluent prose is suddenly free and instant.',
      'Generative AI presents higher education with a double-edged sword: unprecedented drafting help paired with the temptation to outsource thought.',
      'In the rapidly evolving landscape of first-year composition, the hardest question is no longer how to catch AI, but how to keep writing meaningful.',
      'Walk into almost any college writing course today and you will feel the tension of a rapidly evolving landscape shaped by language models.',
      'For a generation raised with autocomplete, generative AI arrives as a double-edged sword that blurs assistance and authorship.',
    ],
    theses: [
      'Universities cannot simply ban language models; they must restructure writing tasks so AI remains a tool rather than a replacement.',
      'Safeguarding critical thinking and authentic voice means designing assignments where students cannot hand the entire argument to a chatbot.',
      'When institutions frame AI as a tool rather than a replacement, students learn where machine fluency ends and genuine judgment begins.',
      'Because detection fails, colleges cannot simply ban AI—they must grade the human decisions behind the draft.',
      'Preserving critical thinking and authentic voice demands treating AI as a tool rather than a replacement across the curriculum.',
    ],
    closings: [
      'Higher education cannot simply ban its way back to 2020; it must build writing classrooms where the student’s own thinking still shows.',
      'Ultimately, keeping AI as a tool rather than a replacement is the only way to protect critical thinking and authentic voice.',
      'If campuses redesign assessment around student judgment, this double-edged sword becomes an occasion to clarify why writing matters.',
      'We cannot simply ban language models from campus, yet we can insist that every student remain the author of their own choices.',
      'In this rapidly evolving landscape, the goal of college writing stays unchanged: developing a mind capable of deciding what to say and why.',
    ],
  },
}

function buildMockEssays(): CorpusEssay[] {
  const providers: ModelProvider[] = ['ChatGPT', 'Gemini', 'Claude']
  const essays: CorpusEssay[] = []

  for (const provider of providers) {
    const meta = PROVIDER_META[provider]
    for (let i = 0; i < 10; i++) {
      const runNumber = i + 1
      const opening = meta.openings[i % meta.openings.length]
      const thesis = meta.theses[(i + Math.floor(i / 5)) % meta.theses.length]
      const closing = meta.closings[(i * 2) % meta.closings.length]
      const fullText = [
        opening,
        `${thesis} Just as calculators reshaped math classrooms without removing the need to understand numbers, language models compel colleges to examine what writing assignments actually measure.`,
        `When students offload every draft to an automated system, paragraphs grow smoother while individual perspective narrows. Over time, convenience encourages passive acceptance rather than deliberate revision, weakening the very habits college writing is meant to strengthen.`,
        closing,
      ].join('\n\n')

      const lower = fullText.toLowerCase()
      const matchedPhraseIds = MOCK_REPEATED_PHRASES.filter((p) =>
        lower.includes(p.phrase.toLowerCase())
      ).map((p) => p.id)

      essays.push({
        id: `${provider.toLowerCase()}-${runNumber}`,
        provider,
        modelId: meta.modelId,
        runNumber,
        title: `${provider} Run #${runNumber} (Placeholder Sample)`,
        openingSentence: opening,
        thesisSentence: thesis,
        closingSentence: closing,
        fullText,
        matchedPhraseIds,
        matchedIdeaIds: ['idea-tool-framing', 'idea-calculator-analogy', 'idea-bans-fail'],
      })
    }
  }

  return essays
}

export const MOCK_CORPUS_ESSAYS: CorpusEssay[] = buildMockEssays()