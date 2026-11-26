import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Maximize2, Minimize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import { PIECE_2_STARTER } from '../content/prose'
import { mockTreeEngine } from '../data/mockTreeEngine'
import {
  createWordTrie,
  getPathIds,
  getPathWords,
  ROOT_ID,
  setNodePredictions,
  splitCommittedAndDraft,
  syncWordsIntoTrie,
  tokenizeForNotepad,
} from '../data/trie'
import type { PredictionBranch, PredictorEngine, WordTrie } from '../types/project'

interface DecisionTreeWorkbenchProps {
  engine?: PredictorEngine
}

interface LayoutNode {
  key: string
  kind: 'root' | 'typed' | 'tab' | 'prediction'
  word: string
  committedId?: string
  isOnActivePath: boolean
  isTop1Prediction?: boolean
  tooltip?: string
  width: number
  x: number
  y: number
  children: LayoutNode[]
}

const NODE_H = 20
const ROW_STEP = 25
const GAP_X = 12

function measurePillWidth(word: string): number {
  return Math.max(22, Math.round(word.length * 6.2 + 12))
}

function buildPredictionChain(
  parentKey: string,
  branch: PredictionBranch,
  branchIndex: number
): LayoutNode | null {
  const words = branch.fullContinuation.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return null

  const pct = branch.probability < 0.01 ? '<1%' : `${Math.round(branch.probability * 100)}%`
  let tail: LayoutNode | null = null

  for (let i = words.length - 1; i >= 0; i--) {
    const w = words[i]
    const node: LayoutNode = {
      key: `${parentKey}-p${branchIndex}-w${i}`,
      kind: 'prediction',
      word: w,
      isOnActivePath: false,
      isTop1Prediction: branchIndex === 0,
      tooltip: i === 0 ? `Predicted #${branchIndex + 1} (${pct})` : undefined,
      width: measurePillWidth(w),
      x: 0,
      y: 0,
      children: tail ? [tail] : [],
    }
    tail = node
  }
  return tail
}

function buildVisibleTree(
  nodeId: string,
  trie: WordTrie,
  inspectedId: string,
  activePathSet: Set<string>
): LayoutNode {
  const node = trie[nodeId]
  const childIds = Object.values(node.children).filter((cid) => Boolean(trie[cid]))
  const committedChildren = childIds.map((cid) =>
    buildVisibleTree(cid, trie, inspectedId, activePathSet)
  )

  // Predictions branch only off the inspected node or leaves at the edge of the tree
  const showPredictions = nodeId === inspectedId || committedChildren.length === 0
  const predictionChildren: LayoutNode[] = []

  if (showPredictions) {
    node.predictions.forEach((branch, idx) => {
      const chainRoot = buildPredictionChain(nodeId, branch, idx)
      if (chainRoot) predictionChildren.push(chainRoot)
    })
  }

  return {
    key: node.id,
    kind: node.origin,
    word: node.word,
    committedId: node.id,
    isOnActivePath: activePathSet.has(node.id),
    width: measurePillWidth(node.word),
    x: 0,
    y: 0,
    children: [...committedChildren, ...predictionChildren],
  }
}

function layoutTree(root: LayoutNode): {
  nodes: LayoutNode[]
  edges: Array<{ from: LayoutNode; to: LayoutNode }>
  width: number
  height: number
} {
  let nextRow = 0

  function assignY(n: LayoutNode) {
    if (n.children.length === 0) {
      n.y = 18 + nextRow * ROW_STEP
      nextRow++
      return
    }
    for (const c of n.children) assignY(c)
    n.y = (n.children[0].y + n.children[n.children.length - 1].y) / 2
  }

  function assignX(n: LayoutNode, x: number) {
    n.x = x
    const nextX = x + n.width + GAP_X
    for (const c of n.children) assignX(c, nextX)
  }

  assignY(root)
  assignX(root, 14)

  const flatNodes: LayoutNode[] = []
  const flatEdges: Array<{ from: LayoutNode; to: LayoutNode }> = []
  let maxX = 480
  let maxY = 200

  function collect(n: LayoutNode) {
    flatNodes.push(n)
    maxX = Math.max(maxX, n.x + n.width + 20)
    maxY = Math.max(maxY, n.y + NODE_H + 16)
    for (const c of n.children) {
      flatEdges.push({ from: n, to: c })
      collect(c)
    }
  }

  collect(root)
  return { nodes: flatNodes, edges: flatEdges, width: maxX, height: maxY }
}

export function DecisionTreeWorkbench({ engine = mockTreeEngine }: DecisionTreeWorkbenchProps) {
  const [text, setText] = useState('')
  const [trie, setTrie] = useState<WordTrie>(createWordTrie)
  const [cursorNodeId, setCursorNodeId] = useState<string>(ROOT_ID)
  const [inspectedNodeId, setInspectedNodeId] = useState<string>(ROOT_ID)
  const [expandedCanvas, setExpandedCanvas] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })

  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const draggingRef = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(null)
  const trieRef = useRef(trie)
  const idCounterRef = useRef(1)
  const pendingNodeIdsRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    trieRef.current = trie
  }, [trie])

  const nextId = useCallback(() => `n-${idCounterRef.current++}`, [])

  const ensurePredictions = useCallback(
    async (nodeId: string, snapshotTrie: WordTrie) => {
      const node = snapshotTrie[nodeId]
      if (!node || node.predictions.length > 0 || pendingNodeIdsRef.current.has(nodeId)) return
      pendingNodeIdsRef.current.add(nodeId)
      const pathText = getPathWords(snapshotTrie, nodeId).join(' ')
      const fullText = pathText ? `${PIECE_2_STARTER.text} ${pathText}` : PIECE_2_STARTER.text
      const pred = await engine.predictNext(fullText)
      pendingNodeIdsRef.current.delete(nodeId)

      setTrie((prev) => {
        if (!prev[nodeId]) return prev
        const next = setNodePredictions(prev, nodeId, pred.branches)
        trieRef.current = next
        return next
      })
    },
    [engine]
  )

  // Seed root predictions on mount
  useEffect(() => {
    void ensurePredictions(ROOT_ID, trieRef.current)
  }, [ensurePredictions])

  const { committedWords, draftWord } = useMemo(() => splitCommittedAndDraft(text), [text])
  const cursorNode = trie[cursorNodeId] ?? trie[ROOT_ID]
  const topPrediction = cursorNode.predictions[0] ?? null

  // Compute trailing ghost text (works both at word boundary and mid-word prefix)
  const ghostSuffix = useMemo(() => {
    if (!topPrediction) return ''
    if (!draftWord) {
      const needsSpace = text.length > 0 && !/\s$/.test(text)
      return needsSpace ? ` ${topPrediction.fullContinuation}` : topPrediction.fullContinuation
    }
    if (topPrediction.fullContinuation.toLowerCase().startsWith(draftWord.toLowerCase())) {
      return topPrediction.fullContinuation.slice(draftWord.length)
    }
    return ''
  }, [topPrediction, draftWord, text])

  const syncComposerText = useCallback(
    (nextText: string, tabFromWordIndex?: number) => {
      setText(nextText)
      const { committedWords: words } = splitCommittedAndDraft(nextText)
      const { trie: updatedTrie, cursorNodeId: nextCursor, createdNodeIds } = syncWordsIntoTrie(
        trieRef.current,
        words,
        'typed',
        nextId,
        tabFromWordIndex !== undefined
          ? (idx) => (idx >= tabFromWordIndex ? 'tab' : 'typed')
          : undefined
      )

      trieRef.current = updatedTrie
      setTrie(updatedTrie)
      setCursorNodeId(nextCursor)
      setInspectedNodeId(nextCursor)

      for (const nid of createdNodeIds) {
        void ensurePredictions(nid, updatedTrie)
      }
      void ensurePredictions(nextCursor, updatedTrie)
    },
    [ensurePredictions, nextId]
  )

  const handleAcceptTab = useCallback(() => {
    if (!ghostSuffix) return
    const tabStartIndex = committedWords.length
    const accepted = `${text}${ghostSuffix} `
    syncComposerText(accepted, tabStartIndex)
  }, [committedWords.length, ghostSuffix, syncComposerText, text])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab' && ghostSuffix) {
      e.preventDefault()
      handleAcceptTab()
    }
  }

  const handleClear = () => {
    const fresh = createWordTrie()
    pendingNodeIdsRef.current.clear()
    trieRef.current = fresh
    setTrie(fresh)
    setText('')
    setCursorNodeId(ROOT_ID)
    setInspectedNodeId(ROOT_ID)
    setZoom(1)
    setPan({ x: 0, y: 0 })
    void ensurePredictions(ROOT_ID, fresh)
    textareaRef.current?.focus()
  }

  const notepadSegments = useMemo(() => tokenizeForNotepad(text, trie), [text, trie])
  const activePathSet = useMemo(() => new Set(getPathIds(trie, cursorNodeId)), [trie, cursorNodeId])

  const layout = useMemo(() => {
    const safeInspected = trie[inspectedNodeId] ? inspectedNodeId : cursorNodeId
    const visibleRoot = buildVisibleTree(ROOT_ID, trie, safeInspected, activePathSet)
    return layoutTree(visibleRoot)
  }, [trie, inspectedNodeId, cursorNodeId, activePathSet])

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-node-interactive="true"]')) return
    draggingRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      panX: pan.x,
      panY: pan.y,
    }
    ;(e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return
    const dx = (e.clientX - draggingRef.current.startX) / zoom
    const dy = (e.clientY - draggingRef.current.startY) / zoom
    setPan({
      x: draggingRef.current.panX + dx,
      y: draggingRef.current.panY + dy,
    })
  }

  const handlePointerUp = () => {
    draggingRef.current = null
  }

  return (
    <section className="workbench-shell" aria-label="Piece 2: Interactive Decision Tree">
      <div className="workbench-header">
        <h3 className="workbench-title">{PIECE_2_STARTER.topicLabel}</h3>
        <button type="button" className="btn-ghost" onClick={handleClear}>
          <RotateCcw size={13} aria-hidden="true" />
          Clear
        </button>
      </div>

      {/* Plain Google Docs / Notepad Composer (text color only, zero word boxes) */}
      <div className="notepad-sheet" onClick={() => textareaRef.current?.focus()}>
        <p className="notepad-starter">{PIECE_2_STARTER.text}</p>

        <div className="notepad-input-layer">
          <div className="notepad-mirror" aria-hidden="true">
            {notepadSegments.map((seg, idx) => (
              <span
                key={idx}
                className={seg.origin === 'tab' ? 'notepad-text-tab' : 'notepad-text-typed'}
              >
                {seg.text}
              </span>
            ))}
            {ghostSuffix && <span className="notepad-text-ghost">{ghostSuffix}</span>}
            {!text && !ghostSuffix && <span className="notepad-placeholder">Continue writing…</span>}
            {'\u200b'}
          </div>

          <textarea
            ref={textareaRef}
            className="notepad-textarea"
            value={text}
            onChange={(e) => syncComposerText(e.target.value)}
            onKeyDown={handleKeyDown}
            spellCheck={true}
            rows={4}
            aria-label="Continue writing the essay"
          />
        </div>
      </div>

      {/* Dense Non-Overlapping Word-Node Decision Tree */}
      <div className={`tree-canvas-card ${expandedCanvas ? 'tree-canvas-expanded' : ''}`}>
        <div className="tree-toolbar">
          <div className="tree-toolbar-left">
            <span className="tree-toolbar-title">Decision Tree</span>
            <span className="tree-toolbar-sub">
              Click any node to inspect · Tab accepts gray text
            </span>
          </div>
          <div className="tree-toolbar-controls">
            <button
              type="button"
              className="btn-icon"
              onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.15).toFixed(2)))}
              aria-label="Zoom out"
            >
              <ZoomOut size={14} />
            </button>
            <span className="zoom-label">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              className="btn-icon"
              onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.15).toFixed(2)))}
              aria-label="Zoom in"
            >
              <ZoomIn size={14} />
            </button>
            <button
              type="button"
              className="btn-icon"
              onClick={() => setExpandedCanvas((v) => !v)}
              aria-label={expandedCanvas ? 'Compact height' : 'Expand height'}
            >
              {expandedCanvas ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
          </div>
        </div>

        <div
          className="tree-viewport"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <svg
            className="tree-svg"
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            style={{
              width: `${layout.width}px`,
              height: `${layout.height}px`,
              transform: `translate(${pan.x * zoom}px, ${pan.y * zoom}px) scale(${zoom})`,
              transformOrigin: '0 0',
            }}
          >
            {layout.edges.map(({ from, to }) => {
              const x1 = from.x + from.width
              const y1 = from.y
              const x2 = to.x
              const y2 = to.y
              const midX = (x1 + x2) / 2

              const isPred = to.kind === 'prediction'
              const stroke = isPred
                ? to.isTop1Prediction
                  ? '#d97706'
                  : '#d4d4d8'
                : to.isOnActivePath
                  ? to.kind === 'tab'
                    ? '#d97706'
                    : '#18181b'
                  : '#a1a1aa'

              return (
                <path
                  key={`${from.key}->${to.key}`}
                  d={`M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={isPred ? (to.isTop1Prediction ? 1.4 : 1.1) : to.isOnActivePath ? 2 : 1.4}
                  strokeDasharray={isPred ? '3 2' : undefined}
                />
              )
            })}

            {layout.nodes.map((n) => {
              const isInspected = Boolean(n.committedId && n.committedId === inspectedNodeId)
              const isPred = n.kind === 'prediction'
              const rectClass = isPred
                ? n.isTop1Prediction
                  ? 'node-pill-pred-top1'
                  : 'node-pill-pred'
                : n.kind === 'root'
                  ? 'node-pill-root'
                  : n.kind === 'tab'
                    ? 'node-pill-ai'
                    : n.isOnActivePath
                      ? 'node-pill-typed'
                      : 'node-pill-saved'

              return (
                <g
                  key={n.key}
                  data-node-interactive={n.committedId ? 'true' : undefined}
                  className={`${n.committedId ? 'tree-node' : ''} ${isInspected ? 'tree-node-active' : ''}`}
                  onClick={
                    n.committedId
                      ? () => {
                          setInspectedNodeId(n.committedId!)
                        }
                      : undefined
                  }
                >
                  {n.tooltip && <title>{n.tooltip}</title>}
                  <rect
                    x={n.x}
                    y={n.y - NODE_H / 2}
                    width={n.width}
                    height={NODE_H}
                    rx={5}
                    className={rectClass}
                  />
                  <text
                    x={n.x + n.width / 2}
                    y={n.y + 3.5}
                    textAnchor="middle"
                    className={
                      isPred
                        ? 'node-text-pred'
                        : n.kind === 'root'
                          ? 'node-text-root'
                          : n.kind === 'tab'
                            ? 'node-text-ai'
                            : n.isOnActivePath
                              ? 'node-text-typed'
                              : 'node-text-saved'
                    }
                  >
                    {n.word}
                  </text>
                </g>
              )
            })}
          </svg>
        </div>
      </div>
    </section>
  )
}