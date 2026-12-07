import { useEffect, useId, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Info, X } from 'lucide-react'
import rawCorpus from '../data/corpus.json'
import type { CorpusData, CorpusEssay, ModelProvider } from '../types/project'

const CORPUS = rawCorpus as CorpusData
const PROVIDERS: readonly ModelProvider[] = ['Claude Sonnet', 'Claude Haiku', 'Gemini']

function exactModelName(provider: ModelProvider): string {
  if (provider === 'Claude Sonnet') return 'Sonnet 5.5'
  if (provider === 'Claude Haiku') return 'Haiku 5.5'
  return 'Hydrogen 4'
}

function ProviderLogo({ provider }: { provider: ModelProvider }) {
  const gradId = useId()
  if (provider === 'Gemini') {
    return (
      <svg
        className="provider-logo"
        viewBox="0 0 24 24"
        width="15"
        height="15"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1C7DF7" />
            <stop offset="55%" stopColor="#6C73F7" />
            <stop offset="100%" stopColor="#A970FF" />
          </linearGradient>
        </defs>
        <path
          fill={`url(#${gradId})`}
          d="M12 1C12 8.2 8.2 12 1 12c7.2 0 11 3.8 11 11 0-7.2 3.8-11 11-11-7.2 0-11-3.8-11-11Z"
        />
      </svg>
    )
  }

  return (
    <svg
      className="provider-logo"
      viewBox="0 0 24 24"
      width="15"
      height="15"
      aria-hidden="true"
    >
      <path
        fill="#D97757"
        d="M4.709 15.955l4.72-2.647.08-.23-.08-.128H9.2l-.79-.048-2.698-.073-2.339-.097-2.266-.122-.571-.121L0 11.784l.055-.352.48-.321.686.06 1.52.103 2.278.158 1.652.097 2.449.255h.389l.055-.157-.134-.098-.103-.097-2.358-1.596-2.552-1.688-1.336-.972-.724-.491-.364-.462-.158-1.008.656-.722.881.06.225.061.893.686 1.908 1.476 2.491 1.833.365.304.145-.103.019-.073-.164-.274-1.355-2.446-1.446-2.49-.644-1.032-.17-.619a2.97 2.97 0 01-.104-.729L6.283.134 6.696 0l.996.134.42.364.62 1.414 1.002 2.229 1.555 3.03.456.898.243.832.091.255h.158V9.01l.128-1.706.237-2.095.23-2.695.08-.76.376-.91.747-.492.584.28.48.685-.067.444-.286 1.851-.559 2.903-.364 1.942h.212l.243-.242.985-1.306 1.652-2.064.73-.82.85-.904.547-.431h1.033l.76 1.129-.34 1.166-1.064 1.347-.881 1.142-1.264 1.7-.79 1.36.073.11.188-.02 2.856-.606 1.543-.28 1.841-.315.833.388.091.395-.328.807-1.969.486-2.309.462-3.439.813-.042.03.049.061 1.549.146.662.036h1.622l3.02.225.79.522.474.638-.079.485-1.215.62-1.64-.389-3.829-.91-1.312-.329h-.182v.11l1.093 1.068 2.006 1.81 2.509 2.33.127.578-.322.455-.34-.049-2.205-1.657-.851-.747-1.926-1.62h-.128v.17l.444.649 2.345 3.522.122 1.08-.17.353-.608.213-.668-.122-1.374-1.925-1.415-2.167-1.143-1.943-.14.08-.674 7.254-.316.37-.729.28-.607-.461-.322-.747.322-1.476.389-1.924.315-1.53.286-1.9.17-.632-.012-.042-.14.018-1.434 1.967-2.18 2.945-1.726 1.845-.414.164-.717-.37.067-.662.401-.589 2.388-3.036 1.44-1.882.93-1.086-.006-.158h-.055L4.132 18.56l-1.13.146-.487-.456.061-.746.231-.243 1.908-1.312-.006.006z"
      />
    </svg>
  )
}

function ModelLabel({ provider }: { provider: ModelProvider }) {
  return (
    <span className="model-label">
      <ProviderLogo provider={provider} />
      <span>{exactModelName(provider)}</span>
    </span>
  )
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
        <h3 className="workbench-title">3 Models {'\u00b7'} 10 Essays Each</h3>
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
            <span className="method-models">
              <strong>Models (10 stateless runs each):</strong>
              {PROVIDERS.map((p) => (
                <ModelLabel key={p} provider={p} />
              ))}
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
              <span className="mono-tag arg-row-count">
                {arg.essayCount}/{CORPUS.metadata.totalEssays}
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
              return (
                <div key={provider} className="proof-col">
                  <div className="proof-col-header">
                    <ModelLabel provider={provider} />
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
                <div className="drawer-model-row">
                  <ModelLabel provider={drawer.essay.provider} />
                  <span className="mono-tag">Run #{drawer.essay.runNumber} of 10</span>
                </div>
                <h4 className="drawer-title">{drawer.essay.title}</h4>
                <p className="drawer-sub">
                  {drawer.essay.wordCount.toLocaleString()} words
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
