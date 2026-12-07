import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Info, X } from 'lucide-react'
import rawCorpus from '../data/corpus.json'
import type { CorpusData, CorpusEssay, ModelProvider } from '../types/project'

const CORPUS = rawCorpus as CorpusData
const PROVIDERS: readonly ModelProvider[] = ['Claude Sonnet', 'Claude Haiku', 'Gemini']

function providerKey(provider: ModelProvider): string {
  if (provider === 'Claude Sonnet') return 'sonnet'
  if (provider === 'Claude Haiku') return 'haiku'
  return 'gemini'
}

interface DrawerState {
  essay: CorpusEssay
  focusParagraphIndex: number | null
}

export function ConvergenceExplorer() {
  const [selectedArgId, setSelectedArgId] = useState<string>(CORPUS.arguments[0]?.id ?? '')
  const [methodOpen, setMethodOpen] = useState(false)
  const [drawer, setDrawer] = useState<DrawerState | null>(null)
  const focusParaRef = useRef<HTMLParagraphElement | null>(null)

  const activeArg =
    CORPUS.arguments.find((a) => a.id === selectedArgId) ?? CORPUS.arguments[0] ?? null

  const drawerIndex = drawer
    ? CORPUS.essays.findIndex((e) => e.id === drawer.essay.id)
    : -1

  useEffect(() => {
    if (drawer && drawer.focusParagraphIndex !== null && focusParaRef.current) {
      focusParaRef.current.scrollIntoView({ behavior: 'auto', block: 'center' })
    }
  }, [drawer])

  useEffect(() => {
    if (!drawer) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawer(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [drawer])

  const openEssayAtParagraph = (essayId: string, paragraphIndex: number) => {
    const found = CORPUS.essays.find((e) => e.id === essayId)
    if (found) {
      setDrawer({ essay: found, focusParagraphIndex: paragraphIndex })
    }
  }

  return (
    <section className="workbench-shell" aria-label="Piece 1: 30 AI Essays Repeated Arguments">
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
        </div>
      </div>

      {methodOpen && (
        <div className="method-panel">
          <div className="method-meta-row">
            <span>
              <strong>Models (10 stateless runs each):</strong>{' '}
              {CORPUS.metadata.models
                .map((m) => `${m.provider} (${m.modelId})`)
                .join(' · ')}
            </span>
          </div>
          <p className="method-note">{CORPUS.metadata.promptNote}</p>
          <details className="method-prompt-details">
            <summary>Show exact prompt given to all 30 runs</summary>
            <pre className="method-prompt-pre">{CORPUS.metadata.prompt}</pre>
          </details>
        </div>
      )}

      {/* Repeated arguments selector */}
      <div className="arg-list" role="tablist" aria-label="Repeated arguments across 30 essays">
        {CORPUS.arguments.map((arg) => {
          const selected = activeArg?.id === arg.id
          const pct = Math.round((arg.essayCount / CORPUS.metadata.totalEssays) * 100)
          return (
            <button
              key={arg.id}
              type="button"
              role="tab"
              aria-selected={selected}
              className={`arg-row ${selected ? 'arg-row-active' : ''}`}
              onClick={() => setSelectedArgId(arg.id)}
            >
              <span className="arg-row-title">{arg.title}</span>
              <span className="arg-row-metric">
                <span className="arg-bar-track" aria-hidden="true">
                  <span className="arg-bar-fill" style={{ width: `${pct}%` }} />
                </span>
                <span className="mono-tag arg-row-count">
                  {arg.essayCount}/{CORPUS.metadata.totalEssays}
                </span>
              </span>
            </button>
          )
        })}
      </div>

      {/* Side-by-side proof comparison across all 3 models */}
      {activeArg && (
        <div className="proof-panel" role="tabpanel" aria-label={activeArg.title}>
          <p className="proof-summary">{activeArg.summary}</p>

          <div className="proof-columns">
            {PROVIDERS.map((provider) => {
              const items = activeArg.proofs.filter((p) => p.provider === provider)
              const pKey = providerKey(provider)
              return (
                <div key={provider} className="proof-col">
                  <div className="proof-col-header">
                    <span className={`provider-badge provider-${pKey}`}>{provider}</span>
                    <span className="mono-tag">{items.length}/10</span>
                  </div>

                  <div className="proof-col-list">
                    {items.length === 0 ? (
                      <p className="proof-empty">None of the 10 runs made this argument.</p>
                    ) : (
                      items.map((item) => (
                        <button
                          key={item.essayId}
                          type="button"
                          className="proof-card"
                          onClick={() => openEssayAtParagraph(item.essayId, item.paragraphIndex)}
                        >
                          <div className="proof-card-meta">
                            <span className="mono-tag proof-run">#{item.runNumber}</span>
                            <span className="proof-essay-title">{item.essayTitle}</span>
                          </div>
                          <p className="proof-excerpt">
                            {'\u201c'}
                            {item.excerpt}
                            {'\u201d'}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Full Essay Reader Drawer */}
      {drawer && (
        <div className="drawer-backdrop" onClick={() => setDrawer(null)}>
          <aside
            className="essay-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={drawer.essay.title}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="drawer-header">
              <div>
                <span className={`provider-badge provider-${providerKey(drawer.essay.provider)}`}>
                  {drawer.essay.provider} {'\u00b7'} Run #{drawer.essay.runNumber} of 10
                </span>
                <h4 className="drawer-title">{drawer.essay.title}</h4>
                <p className="drawer-sub">
                  {drawer.essay.modelId} {'\u00b7'} {drawer.essay.wordCount.toLocaleString()} words
                </p>
              </div>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setDrawer(null)}
                aria-label="Close essay reader"
              >
                <X size={18} />
              </button>
            </div>

            <div className="drawer-toolbar">
              <span className="drawer-context-note">
                {drawer.focusParagraphIndex !== null
                  ? 'Highlighted passage matches the selected argument'
                  : 'Full essay text'}
              </span>
              <div className="drawer-nav">
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  disabled={drawerIndex <= 0}
                  onClick={() =>
                    setDrawer({
                      essay: CORPUS.essays[drawerIndex - 1],
                      focusParagraphIndex: null,
                    })
                  }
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
                  onClick={() =>
                    setDrawer({
                      essay: CORPUS.essays[drawerIndex + 1],
                      focusParagraphIndex: null,
                    })
                  }
                >
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </div>

            <div className="drawer-body">
              {drawer.essay.paragraphs.map((para, i) => {
                const isFocused = drawer.focusParagraphIndex === i
                return (
                  <p
                    key={i}
                    ref={isFocused ? focusParaRef : null}
                    className={isFocused ? 'drawer-para-focus' : undefined}
                  >
                    {para}
                  </p>
                )
              })}

              {drawer.essay.worksCited.length > 0 && (
                <>
                  <h5 className="drawer-wc-heading">Works Cited</h5>
                  {drawer.essay.worksCited.map((entry, i) => (
                    <p key={`wc-${i}`} className="drawer-wc-entry">
                      {entry}
                    </p>
                  ))}
                </>
              )}
            </div>
          </aside>
        </div>
      )}
    </section>
  )
}
