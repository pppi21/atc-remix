import { lazy, Suspense, useMemo, useState } from 'react'
import { BookMarked, ChevronDown, ChevronUp, Eye, EyeOff } from 'lucide-react'
import { ConvergenceExplorer } from './components/ConvergenceExplorer'
import { DecisionTreeWorkbench } from './components/DecisionTreeWorkbench'
import { ProseSlot } from './components/ProseSlot'
import { countWords, PROSE_SLOTS, SITE_META, WORKS_CITED } from './content/prose'

const LazyBenchmarkPage = lazy(() =>
  import('./spike/BenchmarkPage').then((m) => ({ default: m.BenchmarkPage }))
)

export function App() {
  const isSpikeMode =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('spike') === '1'

  const [showGuides, setShowGuides] = useState(true)
  const [citationsOpen, setCitationsOpen] = useState(false)

  const totalDraftWords = useMemo(() => {
    return Object.values(PROSE_SLOTS).reduce((acc, s) => acc + countWords(s.draftText), 0)
  }, [])

  if (isSpikeMode) {
    return (
      <Suspense fallback={<p style={{ padding: 24 }}>Loading benchmark spike…</p>}>
        <LazyBenchmarkPage />
      </Suspense>
    )
  }

  return (
    <div className="page-shell">
      <header className="site-topbar">
        <div className="topbar-inner">
          <div className="topbar-brand">
            <span className="topbar-title">{SITE_META.workingTitle}</span>
            <span className="topbar-divider" aria-hidden="true">/</span>
            <span className="topbar-meta">{SITE_META.course}</span>
          </div>
          <nav className="topbar-nav" aria-label="Page sections">
            <a href="#piece-2">Decision Tree</a>
            <a href="#piece-1">30 Essays</a>
            <a href="#works-cited">Sources</a>
            <span className="word-counter-pill" title="Total written prose words across all slots">
              {totalDraftWords} / ~{SITE_META.targetTotalWords} words
            </span>
            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={() => setShowGuides((v) => !v)}
              title="Toggle Draft 1 writing guides"
            >
              {showGuides ? <EyeOff size={13} /> : <Eye size={13} />}
              {showGuides ? 'Hide guides' : 'Draft guides'}
            </button>
          </nav>
        </div>
      </header>

      <main className="main-content">
        <section className="hero-section prose-column">
          <p className="hero-kicker">
            A Multimodal Essay for UMass Amherst Students · Draft 1 Wireframe
          </p>
          <h1 className="hero-title">{SITE_META.workingTitle}</h1>
          <p className="hero-subtitle">{SITE_META.subtitle}</p>
          <div className="hero-byline">
            <span>By {SITE_META.author}</span>
            <span className="sep">·</span>
            <span>Modes: Written text, visual, interactive</span>
          </div>
        </section>

        <ProseSlot slot={PROSE_SLOTS.heroHook} showGuides={showGuides} />
        <ProseSlot slot={PROSE_SLOTS.piece2Setup} showGuides={showGuides} />

        <div id="piece-2" className="wide-band">
          <DecisionTreeWorkbench />
        </div>

        <ProseSlot slot={PROSE_SLOTS.bridgeLearning} showGuides={showGuides} />
        <ProseSlot slot={PROSE_SLOTS.piece1Setup} showGuides={showGuides} />

        <div id="piece-1" className="wide-band">
          <ConvergenceExplorer />
        </div>

        <ProseSlot slot={PROSE_SLOTS.closingTakeaway} showGuides={showGuides} />

        <section id="works-cited" className="prose-column citations-section">
          <button
            type="button"
            className="citations-toggle"
            onClick={() => setCitationsOpen((v) => !v)}
            aria-expanded={citationsOpen}
          >
            <span className="citations-toggle-label">
              <BookMarked size={16} aria-hidden="true" />
              Works Cited ({WORKS_CITED.length} peer-reviewed sources from ATC)
            </span>
            {citationsOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          {citationsOpen && (
            <ol className="citations-list">
              {WORKS_CITED.map((cite) => (
                <li key={cite.id} className="citation-item">
                  <span dangerouslySetInnerHTML={{ __html: cite.mlaHtml }} />{' '}
                  {cite.url && (
                    <a href={cite.url} target="_blank" rel="noreferrer">
                      {cite.url}
                    </a>
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>
      </main>

      <footer className="site-footer">
        <div className="prose-column footer-inner">
          <span>
            {SITE_META.author} · {SITE_META.course}
          </span>
          <span>Remixed from “Every Student Has the Same Ghostwriter”</span>
        </div>
      </footer>
    </div>
  )
}

export default App