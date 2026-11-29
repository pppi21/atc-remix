import { useMemo, useState } from 'react'
import { BookOpen, ChevronLeft, ChevronRight, Info, X } from 'lucide-react'
import rawCorpus from '../data/corpus.json'
import type { CorpusData, CorpusEssay, ModelProvider } from '../types/project'

const CORPUS = rawCorpus as CorpusData

type SliceMode = 'title' | 'opening' | 'thesis' | 'closing'
type ExplorerTab = 'essays' | 'sources' | 'ideas'

const PROVIDERS: readonly ModelProvider[] = ['Claude Sonnet', 'Claude Haiku', 'Gemini']

function providerKey(provider: ModelProvider): string {
  if (provider === 'Claude Sonnet') return 'sonnet'
  if (provider === 'Claude Haiku') return 'haiku'
  return 'gemini'
}

function shortProviderLabel(provider: ModelProvider): string {
  if (provider === 'Claude Sonnet') return 'Sonnet'
  if (provider === 'Claude Haiku') return 'Haiku'
  return 'Gemini'
}

function getEssaySlice(essay: CorpusEssay, slice: SliceMode): string {
  if (slice === 'title') return essay.title
  if (slice === 'opening') return essay.openingSentence
  if (slice === 'thesis') return essay.thesisSentence
  return essay.closingSentence
}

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
        title={`Repeated phrase: “${match.phrase}” — click to spotlight`}
      >
        {part}
      </mark>
    )
  })
}

export function ConvergenceExplorer() {
  const [tab, setTab] = useState<ExplorerTab>('essays')
  const [slice, setSlice] = useState<SliceMode>('title')
  const [providerFilter, setProviderFilter] = useState<ModelProvider | 'ALL'>('ALL')
  const [activePhraseId, setActivePhraseId] = useState<string | null>(null)
  const [activeSourceId, setActiveSourceId] = useState<string | null>(null)
  const [methodOpen, setMethodOpen] = useState(false)
  const [drawerEssay, setDrawerEssay] = useState<CorpusEssay | null>(null)
  const [highlightInDrawer, setHighlightInDrawer] = useState(true)

  const togglePhrase = (id: string) => {
    setActivePhraseId((prev) => (prev === id ? null : id))
  }

  const activeSourceObj = useMemo(
    () => CORPUS.sharedSources.find((s) => s.id === activeSourceId) ?? null,
    [activeSourceId]
  )

  const filteredEssays = useMemo(() => {
    return CORPUS.essays.filter((e) => {
      if (providerFilter !== 'ALL' && e.provider !== providerFilter) return false
      if (activeSourceObj && !activeSourceObj.essayIds.includes(e.id)) return false
      return true
    })
  }, [providerFilter, activeSourceObj])

  // Show phrases that actually appear in the active slice (sorted by hits in this slice)
  const slicePhrases = useMemo(() => {
    const scored = CORPUS.repeatedPhrases
      .map((p) => {
        const lower = p.phrase.toLowerCase()
        const sliceCount = filteredEssays.filter((e) =>
          getEssaySlice(e, slice).toLowerCase().includes(lower)
        ).length
        return { ...p, sliceCount }
      })
      .filter((p) => p.sliceCount >= 2)
      .sort((a, b) => b.sliceCount - a.sliceCount || b.essayCount - a.essayCount)
    return scored.slice(0, 7)
  }, [filteredEssays, slice])

  const activePhraseObj = useMemo(
    () => CORPUS.repeatedPhrases.find((p) => p.id === activePhraseId) ?? null,
    [activePhraseId]
  )

  const drawerIndex = drawerEssay
    ? CORPUS.essays.findIndex((e) => e.id === drawerEssay.id)
    : -1

  const openEssaysForSource = (sourceId: string) => {
    setActiveSourceId(sourceId)
    setActivePhraseId(null)
    setTab('essays')
  }

  return (
    <section className="workbench-shell" aria-label="Piece 1: 30 AI Essays Convergence Explorer">
      <div className="workbench-header">
        <h3 className="workbench-title">30 AI Essays {'\u00b7'} 3 Models</h3>
        <div className="workbench-header-actions">
          <button
            type="button"
            className={`btn-ghost ${methodOpen ? 'btn-ghost-active' : ''}`}
            onClick={() => setMethodOpen((v) => !v)}
            aria-expanded={methodOpen}
          >
            <Info size={13} aria-hidden="true" />
            Prompt &amp; method
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setDrawerEssay(CORPUS.essays[0])}
          >
            <BookOpen size={13} aria-hidden="true" />
            Read archive
          </button>
        </div>
      </div>

      {/* Collapsible Prompt & Method disclosure */}
      {methodOpen && (
        <div className="method-panel">
          <div className="method-meta-row">
            <span>
              <strong>Models (10 stateless runs each):</strong>{' '}
              {CORPUS.metadata.models
                .map((m) => `${m.provider} (${m.modelId})`)
                .join(' · ')}
            </span>
            <span className="mono-tag">
              Cosine similarity: {CORPUS.metadata.similarity.withinModelAvg} within-model ·{' '}
              {CORPUS.metadata.similarity.acrossModelAvg} across-model
            </span>
          </div>
          <p className="method-note">{CORPUS.metadata.promptNote}</p>
          <details className="method-prompt-details">
            <summary>Show exact prompt given to all 30 runs</summary>
            <pre className="method-prompt-pre">{CORPUS.metadata.prompt}</pre>
          </details>
        </div>
      )}

      {/* Primary view controls */}
      <div className="convergence-controls">
        <div className="segmented-control" role="tablist" aria-label="Convergence view">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'essays'}
            className={`seg-btn ${tab === 'essays' ? 'seg-btn-active' : ''}`}
            onClick={() => setTab('essays')}
          >
            30 Essays
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'sources'}
            className={`seg-btn ${tab === 'sources' ? 'seg-btn-active' : ''}`}
            onClick={() => setTab('sources')}
          >
            Shared Sources ({CORPUS.sharedSources.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'ideas'}
            className={`seg-btn ${tab === 'ideas' ? 'seg-btn-active' : ''}`}
            onClick={() => setTab('ideas')}
          >
            Shared Arguments ({CORPUS.recurringIdeas.length})
          </button>
        </div>

        {tab === 'essays' && (
          <div className="filter-row">
            <div className="pill-group" aria-label="Essay slice">
              {(
                [
                  ['title', 'Titles'],
                  ['opening', 'Openings'],
                  ['thesis', 'Theses'],
                  ['closing', 'Closings'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`filter-pill ${slice === key ? 'filter-pill-active' : ''}`}
                  onClick={() => {
                    setSlice(key)
                    setActivePhraseId(null)
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="pill-group" aria-label="Filter by model">
              <button
                type="button"
                className={`filter-pill ${providerFilter === 'ALL' ? 'filter-pill-active' : ''}`}
                onClick={() => setProviderFilter('ALL')}
              >
                All
              </button>
              {PROVIDERS.map((prov) => (
                <button
                  key={prov}
                  type="button"
                  className={`filter-pill ${providerFilter === prov ? 'filter-pill-active' : ''}`}
                  onClick={() => setProviderFilter(prov)}
                >
                  {shortProviderLabel(prov)}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {tab === 'essays' && (
        <>
          {/* Active source filter banner or phrase chips */}
          {(activeSourceObj || slicePhrases.length > 0) && (
            <div className="phrase-chip-bar">
              {activeSourceObj && (
                <span className="source-filter-tag">
                  Citing {activeSourceObj.citation} ({filteredEssays.length})
                  <button
                    type="button"
                    className="source-filter-clear"
                    onClick={() => setActiveSourceId(null)}
                    aria-label="Clear source filter"
                  >
                    <X size={12} />
                  </button>
                </span>
              )}
              {slicePhrases.length > 0 && (
                <>
                  <span className="phrase-chip-label">Repeated:</span>
                  {slicePhrases.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`phrase-chip ${activePhraseId === p.id ? 'phrase-chip-active' : ''}`}
                      onClick={() => togglePhrase(p.id)}
                    >
                      {'\u201c'}
                      {p.phrase}
                      {'\u201d'}
                      <span className="phrase-chip-count">
                        {p.sliceCount}/{filteredEssays.length}
                      </span>
                    </button>
                  ))}
                  {activePhraseId && (
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => setActivePhraseId(null)}
                    >
                      Clear
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {/* Stacked 30-row typographic wall */}
          <div className="sentence-wall">
            {filteredEssays.map((essay) => {
              const text = getEssaySlice(essay, slice)
              const hasActivePhrase =
                !activePhraseObj ||
                text.toLowerCase().includes(activePhraseObj.phrase.toLowerCase())

              return (
                <div
                  key={essay.id}
                  className={`sentence-row ${!hasActivePhrase ? 'sentence-row-dim' : ''}`}
                  onClick={() => setDrawerEssay(essay)}
                >
                  <div className="sentence-row-meta">
                    <span className={`provider-badge provider-${providerKey(essay.provider)}`}>
                      {shortProviderLabel(essay.provider)} #{essay.runNumber}
                    </span>
                  </div>
                  <p className={`sentence-row-text ${slice === 'title' ? 'sentence-row-title' : ''}`}>
                    {renderHighlightedText(
                      text,
                      slicePhrases,
                      activePhraseId,
                      togglePhrase
                    )}
                  </p>
                  <button
                    type="button"
                    className="sentence-open-btn"
                    onClick={(e) => {
                      e.stopPropagation()
                      setDrawerEssay(essay)
                    }}
                  >
                    Read
                  </button>
                </div>
              )
            })}
          </div>
        </>
      )}

      {tab === 'sources' && (
        <div className="sources-table">
          <p className="sources-intro">
            Every essay was asked to cite 3–5 sources with no reading list supplied. Click any
            source to filter the essays that independently chose it.
          </p>
          {CORPUS.sharedSources.map((src) => {
            const pct = Math.round((src.essayCount / CORPUS.metadata.totalEssays) * 100)
            return (
              <button
                key={src.id}
                type="button"
                className="source-row"
                onClick={() => openEssaysForSource(src.id)}
              >
                <div className="source-row-top">
                  <div className="source-row-title">
                    <strong>{src.citation}</strong>
                    <span>{src.title}</span>
                  </div>
                  <span className="mono-tag source-row-count">
                    {src.essayCount} / {CORPUS.metadata.totalEssays}
                  </span>
                </div>
                <div className="source-bar-track" aria-hidden="true">
                  <div className="source-bar-fill" style={{ width: `${pct}%` }} />
                </div>
                <div className="source-row-providers">
                  <span>Sonnet {src.byProvider['Claude Sonnet']}/10</span>
                  <span>Haiku {src.byProvider['Claude Haiku']}/10</span>
                  <span>Gemini {src.byProvider.Gemini}/10</span>
                </div>
              </button>
            )
          })}
        </div>
      )}

      {tab === 'ideas' && (
        <div className="ideas-grid">
          {CORPUS.recurringIdeas.map((idea) => (
            <article key={idea.id} className="idea-card">
              <div className="idea-card-head">
                <h4>{idea.title}</h4>
                <span className="mono-tag">
                  {idea.essayCount} / {CORPUS.metadata.totalEssays} essays
                </span>
              </div>
              <p className="idea-desc">{idea.description}</p>
              <div className="idea-provider-counts">
                <span className="provider-badge provider-sonnet">
                  Sonnet {idea.byProvider['Claude Sonnet']}/10
                </span>
                <span className="provider-badge provider-haiku">
                  Haiku {idea.byProvider['Claude Haiku']}/10
                </span>
                <span className="provider-badge provider-gemini">
                  Gemini {idea.byProvider.Gemini}/10
                </span>
              </div>
              <div className="idea-excerpts">
                {idea.sampleExcerpts.map((ex) => (
                  <blockquote key={ex.essayId} className="idea-excerpt">
                    <div className="idea-excerpt-head">
                      <span className={`provider-badge provider-${providerKey(ex.provider)}`}>
                        {shortProviderLabel(ex.provider)} #{ex.runNumber}
                      </span>
                      <button
                        type="button"
                        className="sentence-open-btn"
                        onClick={() => {
                          const target = CORPUS.essays.find((e) => e.id === ex.essayId)
                          if (target) setDrawerEssay(target)
                        }}
                      >
                        Read full
                      </button>
                    </div>
                    <p>
                      {'\u201c'}
                      {ex.excerpt}
                      {'\u201d'}
                    </p>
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
                <span className={`provider-badge provider-${providerKey(drawerEssay.provider)}`}>
                  {drawerEssay.provider} {'\u00b7'} Run #{drawerEssay.runNumber} of 10
                </span>
                <h4 className="drawer-title">{drawerEssay.title}</h4>
                <p className="drawer-sub">
                  {drawerEssay.modelId} {'\u00b7'} {drawerEssay.wordCount.toLocaleString()} words
                </p>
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
                  onClick={() => setDrawerEssay(CORPUS.essays[drawerIndex - 1])}
                >
                  <ChevronLeft size={14} /> Prev
                </button>
                <span className="mono-tag">
                  {drawerIndex + 1} / {CORPUS.essays.length}
                </span>
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  disabled={drawerIndex >= CORPUS.essays.length - 1}
                  onClick={() => setDrawerEssay(CORPUS.essays[drawerIndex + 1])}
                >
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </div>

            <div className="drawer-body">
              {drawerEssay.fullText.split('\n\n').map((para, i) => {
                if (para === 'Works Cited') {
                  return (
                    <h5 key={i} className="drawer-wc-heading">
                      Works Cited
                    </h5>
                  )
                }
                return (
                  <p key={i}>
                    {highlightInDrawer
                      ? renderHighlightedText(
                          para,
                          CORPUS.repeatedPhrases,
                          activePhraseId,
                          togglePhrase
                        )
                      : para}
                  </p>
                )
              })}
            </div>
          </aside>
        </div>
      )}
    </section>
  )
}
