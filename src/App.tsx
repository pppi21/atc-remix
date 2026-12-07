import { lazy, Suspense, useState } from 'react'
import { BookMarked, ChevronDown, ChevronUp } from 'lucide-react'
import { ConvergenceExplorer } from './components/ConvergenceExplorer'
import { DecisionTreeWorkbench } from './components/DecisionTreeWorkbench'
import { ProseSlot } from './components/ProseSlot'
import { PROSE_SLOTS, WORKS_CITED } from './content/prose'

const LazyBenchmarkPage = lazy(() =>
  import('./spike/BenchmarkPage').then((m) => ({ default: m.BenchmarkPage }))
)

export function App() {
  const params =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null
  const isSpikeMode = params?.get('spike') === '1'
  const showGuides = params?.get('guides') === '1'

  const [citationsOpen, setCitationsOpen] = useState(false)

  if (isSpikeMode) {
    return (
      <Suspense fallback={<p style={{ padding: 24 }}>Loading benchmark spike{'\u2026'}</p>}>
        <LazyBenchmarkPage />
      </Suspense>
    )
  }

  return (
    <div className="page-shell">
      <main className="main-content">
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
              Works Cited ({WORKS_CITED.length})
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
    </div>
  )
}

export default App
