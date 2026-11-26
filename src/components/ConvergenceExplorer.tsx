import { useMemo, useState } from 'react'
import { BookOpen, ChevronLeft, ChevronRight, FileText, Layers, X } from 'lucide-react'
import {
  MOCK_CORPUS_ESSAYS,
  MOCK_RECURRING_IDEAS,
  MOCK_REPEATED_PHRASES,
} from '../data/mockCorpus'
import type { CorpusEssay, ModelProvider } from '../types/project'

type SliceMode = 'opening' | 'thesis' | 'closing'
type ExplorerTab = 'sentences' | 'ideas'

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function renderHighlightedText(
  text: string,
  phrases: Array<{ id: string; phrase: string }>,
  activePhraseId: string | null,
  onSelectPhrase: (id: string) => void
) {
  if (phrases.length === 0) return text

  const sorted = [...phrases].sort((a, b) => b.phrase.length - a.phrase.length)
  const regex = new RegExp(`(${sorted.map((p) => escapeRegExp(p.phrase)).join('|')})`, 'gi')
  const parts = text.split(regex)

  return parts.map((part, idx) => {
    const match = sorted.find((p) => p.phrase.toLowerCase() === part.toLowerCase())
    if (!match) return <span key={idx}>{part}</span>
    const isFocused = activePhraseId === match.id
    const isDimmed = activePhraseId !== null && !isFocused

    return (
      <mark
        key={idx}
        className={`phrase-mark ${isFocused ? 'phrase-mark-active' : ''} ${isDimmed ? 'phrase-mark-dim' : ''}`}
        onClick={(e) => {
          e.stopPropagation()
          onSelectPhrase(match.id)
        }}
        title={`Repeated phrase: “${match.phrase}” — click to spotlight across all 30 essays`}
      >
        {part}
      </mark>
    )
  })
}

export function ConvergenceExplorer() {
  const [tab, setTab] = useState<ExplorerTab>('sentences')
  const [slice, setSlice] = useState<SliceMode>('opening')
  const [providerFilter, setProviderFilter] = useState<ModelProvider | 'ALL'>('ALL')
  const [activePhraseId, setActivePhraseId] = useState<string | null>(null)
  const [drawerEssay, setDrawerEssay] = useState<CorpusEssay | null>(null)
  const [highlightInDrawer, setHighlightInDrawer] = useState(true)

  const togglePhrase = (id: string) => {
    setActivePhraseId((prev) => (prev === id ? null : id))
  }

  const filteredEssays = useMemo(() => {
    return MOCK_CORPUS_ESSAYS.filter((e) => {
      if (providerFilter !== 'ALL' && e.provider !== providerFilter) return false
      return true
    })
  }, [providerFilter])

  const getSliceText = (essay: CorpusEssay): string => {
    if (slice === 'opening') return essay.openingSentence
    if (slice === 'thesis') return essay.thesisSentence
    return essay.closingSentence
  }

  const activePhraseObj = useMemo(
    () => MOCK_REPEATED_PHRASES.find((p) => p.id === activePhraseId) ?? null,
    [activePhraseId]
  )

  const drawerIndex = drawerEssay
    ? MOCK_CORPUS_ESSAYS.findIndex((e) => e.id === drawerEssay.id)
    : -1

  return (
    <section className="workbench-shell" aria-label="Piece 1: 30 AI Essays Convergence Explorer">
      <div className="workbench-header">
        <div>
          <span className="eyebrow">Visual &amp; Comparative Piece · 30 Essays, 3 Models</span>
          <h3 className="workbench-title">How 30 AI drafts converge on the same phrasing &amp; arguments</h3>
        </div>
        <div className="workbench-header-actions">
          <span className="status-pill status-pill-wireframe">
            Draft 1 Wireframe · Placeholder sample essays
          </span>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setDrawerEssay(MOCK_CORPUS_ESSAYS[0])}
          >
            <BookOpen size={13} aria-hidden="true" />
            Browse all 30 essays
          </button>
        </div>
      </div>

      {/* Primary view toggle */}
      <div className="convergence-controls">
        <div className="segmented-control" role="tablist" aria-label="Convergence view">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'sentences'}
            className={`seg-btn ${tab === 'sentences' ? 'seg-btn-active' : ''}`}
            onClick={() => setTab('sentences')}
          >
            <Layers size={14} aria-hidden="true" />
            Stacked Sentence Wall (30)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'ideas'}
            className={`seg-btn ${tab === 'ideas' ? 'seg-btn-active' : ''}`}
            onClick={() => setTab('ideas')}
          >
            <FileText size={14} aria-hidden="true" />
            Recurring Ideas ({MOCK_RECURRING_IDEAS.length})
          </button>
        </div>

        {tab === 'sentences' && (
          <div className="filter-row">
            <div className="pill-group" aria-label="Sentence slice">
              {(['opening', 'thesis', 'closing'] as SliceMode[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`filter-pill ${slice === s ? 'filter-pill-active' : ''}`}
                  onClick={() => setSlice(s)}
                >
                  {s === 'opening' ? 'Opening sentence' : s === 'thesis' ? 'Thesis' : 'Closing sentence'}
                </button>
              ))}
            </div>
            <div className="pill-group" aria-label="Filter by provider">
              {(['ALL', 'ChatGPT', 'Gemini', 'Claude'] as const).map((prov) => (
                <button
                  key={prov}
                  type="button"
                  className={`filter-pill ${providerFilter === prov ? 'filter-pill-active' : ''}`}
                  onClick={() => setProviderFilter(prov)}
                >
                  {prov === 'ALL' ? 'All 30' : `${prov} (10)`}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {tab === 'sentences' ? (
        <>
          {/* Repeated phrase chips */}
          <div className="phrase-chip-bar">
            <span className="phrase-chip-label">Spotlight repeated phrases:</span>
            {MOCK_REPEATED_PHRASES.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`phrase-chip ${activePhraseId === p.id ? 'phrase-chip-active' : ''}`}
                onClick={() => togglePhrase(p.id)}
              >
                “{p.phrase}”
                <span className="phrase-chip-count">{p.essayCount}/30</span>
              </button>
            ))}
            {activePhraseId && (
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={() => setActivePhraseId(null)}
              >
                Clear spotlight
              </button>
            )}
          </div>

          {/* Stacked 30-row typographic wall */}
          <div className="sentence-wall">
            {filteredEssays.map((essay) => {
              const text = getSliceText(essay)
              const hasActivePhrase =
                !activePhraseObj ||
                text.toLowerCase().includes(activePhraseObj.phrase.toLowerCase())

              return (
                <div
                  key={essay.id}
                  className={`sentence-row ${!hasActivePhrase ? 'sentence-row-dim' : ''}`}
                >
                  <div className="sentence-row-meta">
                    <span className={`provider-badge provider-${essay.provider.toLowerCase()}`}>
                      {essay.provider} #{essay.runNumber}
                    </span>
                  </div>
                  <p className="sentence-row-text">
                    {renderHighlightedText(
                      text,
                      MOCK_REPEATED_PHRASES,
                      activePhraseId,
                      togglePhrase
                    )}
                  </p>
                  <button
                    type="button"
                    className="sentence-open-btn"
                    onClick={() => setDrawerEssay(essay)}
                  >
                    Full essay
                  </button>
                </div>
              )
            })}
          </div>
        </>
      ) : (
        <div className="ideas-grid">
          {MOCK_RECURRING_IDEAS.map((idea) => (
            <article key={idea.id} className="idea-card">
              <div className="idea-card-head">
                <h4>{idea.title}</h4>
                <span className="mono-tag">{idea.essayCount} / 30 essays</span>
              </div>
              <p className="idea-desc">{idea.description}</p>
              <div className="idea-provider-counts">
                <span className="provider-badge provider-chatgpt">ChatGPT: {idea.byProvider.ChatGPT}/10</span>
                <span className="provider-badge provider-gemini">Gemini: {idea.byProvider.Gemini}/10</span>
                <span className="provider-badge provider-claude">Claude: {idea.byProvider.Claude}/10</span>
              </div>
              <div className="idea-excerpts">
                {idea.sampleExcerpts.map((ex) => (
                  <blockquote key={ex.essayId} className="idea-excerpt">
                    <div className="idea-excerpt-head">
                      <span className={`provider-badge provider-${ex.provider.toLowerCase()}`}>
                        {ex.provider} #{ex.runNumber}
                      </span>
                      <button
                        type="button"
                        className="sentence-open-btn"
                        onClick={() => {
                          const target = MOCK_CORPUS_ESSAYS.find((e) => e.id === ex.essayId)
                          if (target) setDrawerEssay(target)
                        }}
                      >
                        Read full
                      </button>
                    </div>
                    <p>“{ex.excerpt}”</p>
                  </blockquote>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Full 30-Essay Archive Drawer */}
      {drawerEssay && (
        <div className="drawer-backdrop" onClick={() => setDrawerEssay(null)}>
          <aside
            className="essay-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={drawerEssay.title}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="drawer-header">
              <div>
                <span className={`provider-badge provider-${drawerEssay.provider.toLowerCase()}`}>
                  {drawerEssay.provider} · Run #{drawerEssay.runNumber} of 10
                </span>
                <h4 className="drawer-title">{drawerEssay.title}</h4>
                <p className="drawer-sub">Model: {drawerEssay.modelId}</p>
              </div>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setDrawerEssay(null)}
                aria-label="Close archive drawer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="drawer-toolbar">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={highlightInDrawer}
                  onChange={(e) => setHighlightInDrawer(e.target.checked)}
                />
                Highlight repeated phrases
              </label>
              <div className="drawer-nav">
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  disabled={drawerIndex <= 0}
                  onClick={() => setDrawerEssay(MOCK_CORPUS_ESSAYS[drawerIndex - 1])}
                >
                  <ChevronLeft size={14} /> Prev
                </button>
                <span className="mono-tag">
                  {drawerIndex + 1} / {MOCK_CORPUS_ESSAYS.length}
                </span>
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  disabled={drawerIndex >= MOCK_CORPUS_ESSAYS.length - 1}
                  onClick={() => setDrawerEssay(MOCK_CORPUS_ESSAYS[drawerIndex + 1])}
                >
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </div>

            <div className="drawer-body">
              {drawerEssay.fullText.split('\n\n').map((para, i) => (
                <p key={i}>
                  {highlightInDrawer
                    ? renderHighlightedText(para, MOCK_REPEATED_PHRASES, activePhraseId, togglePhrase)
                    : para}
                </p>
              ))}
            </div>
          </aside>
        </div>
      )}
    </section>
  )
}