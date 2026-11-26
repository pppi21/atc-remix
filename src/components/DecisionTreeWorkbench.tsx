import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GitBranchPlus, Maximize2, Minimize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import { PIECE_2_STARTER } from '../content/prose'
import { mockTreeEngine } from '../data/mockTreeEngine'
import type { CommittedTreeNode, PredictionBranch, PredictorEngine } from '../types/project'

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

const ROOT_ID = 'root'
const NODE_H = 20
const ROW_STEP = 25
const GAP_X = 12

function measurePillWidth(word: string): number {
  return Math.max(22, Math.round(word.length * 6.2 + 12))
}

function getPathIds(nodesMap: Record<string, CommittedTreeNode>, leafId: string): string[] {
  const path: string[] = []
  let curr: string | null = leafId
  while (curr) {
    path.push(curr)
    curr = nodesMap[curr]?.parentId ?? null
  }
  return path.reverse()
}

function getPathWords(nodesMap: Record<string, CommittedTreeNode>, nodeId: string): string[] {
  return getPathIds(nodesMap, nodeId)
    .slice(1) // exclude root
    .map((id) => nodesMap[id]?.word ?? '')
    .filter(Boolean)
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

  // Strictly linear chain: prediction nodes never branch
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
  nodesMap: Record<string, CommittedTreeNode>,
  inspectedId: string,
  activePathSet: Set<string>
): LayoutNode {
  const node = nodesMap[nodeId]
  const committedChildren = node.children
    .filter((cid) => Boolean(nodesMap[cid]))
    .map((cid) => buildVisibleTree(cid, nodesMap, inspectedId, activePathSet))

  // Show model predictions ONLY from the inspected node OR leaves at the edge of the tree
  const isLeaf = committedChildren.length === 0
  const showPredictions = nodeId === inspectedId || isLeaf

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
      n.y = 20 + nextRow * ROW_STEP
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
  assignX(root, 16)

  const flatNodes: LayoutNode[] = []
  const flatEdges: Array<{ from: LayoutNode; to: LayoutNode }> = []
  let maxX = 480
  let maxY = 220

  function collect(n: LayoutNode) {
    flatNodes.push(n)
    maxX = Math.max(maxX, n.x + n.width + 24)
    maxY = Math.max(maxY, n.y + NODE_H + 20)
    for (const c of n.children) {
      flatEdges.push({ from: n, to: c })
      collect(c)
    }
  }

  collect(root)
  return { nodes: flatNodes, edges: flatEdges, width: maxX, height: maxY }
}

function createInitialTree(): Record<string, CommittedTreeNode> {
  return {
    [ROOT_ID]: {
      id: ROOT_ID,
      parentId: null,
      word: '…by hand.',
      origin: 'root',
      children: [],
      predictions: [],
    },
  }
}

export function DecisionTreeWorkbench({ engine = mockTreeEngine }: DecisionTreeWorkbenchProps) {
  const [nodesMap, setNodesMap] = useState<Record<string, CommittedTreeNode>>(createInitialTree)
  const [cursorNodeId, setCursorNodeId] = useState<string>(ROOT_ID)
  const [inspectedNodeId, setInspectedNodeId] = useState<string>(ROOT_ID)
  const [draftWord, setDraftWord] = useState('')
  const [expandedCanvas, setExpandedCanvas] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })

  const inputRef = useRef<HTMLInputElement | null>(null)
  const draggingRef = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(null)
  const epochRef = useRef(0)
  const nodesRef = useRef(nodesMap)
  const idCounterRef = useRef(1)

  useEffect(() => {
    nodesRef.current = nodesMap
  }, [nodesMap])

  // Load initial predictions on root
  useEffect(() => {
    let active = true
    const epoch = ++epochRef.current
    void engine.predictNext(PIECE_2_STARTER.text).then((res) => {
      if (!active || epoch !== epochRef.current) return
      setNodesMap((prev) => ({
        ...prev,
        [ROOT_ID]: { ...prev[ROOT_ID], predictions: res.branches },
      }))
    })
    return () => {
      active = false
    }
  }, [engine])

  const activePathIds = useMemo(() => getPathIds(nodesMap, cursorNodeId), [nodesMap, cursorNodeId])
  const activePathSet = useMemo(() => new Set(activePathIds), [activePathIds])
  const activeWords = useMemo(
    () => activePathIds.slice(1).map((id) => nodesMap[id]).filter(Boolean),
    [activePathIds, nodesMap]
  )

  const cursorNode = nodesMap[cursorNodeId] ?? nodesMap[ROOT_ID]
  const ghostBranch = cursorNode.predictions[0] ?? null

  const visibleGhostText = useMemo(() => {
    if (!ghostBranch) return ''
    if (!draftWord) return ghostBranch.fullContinuation
    const lowerDraft = draftWord.toLowerCase()
    if (ghostBranch.fullContinuation.toLowerCase().startsWith(lowerDraft)) {
      return ghostBranch.fullContinuation.slice(draftWord.length)
    }
    return ''
  }, [ghostBranch, draftWord])

  const commitWordUnder = useCallback(
    async (parentId: string, rawWord: string, origin: 'typed' | 'tab'): Promise<string> => {
      const word = rawWord.trim()
      if (!word) return parentId

      const currentMap = nodesRef.current
      const parent = currentMap[parentId]
      if (!parent) return parentId

      // Reuse an existing committed child with the same word so revisiting a path merges cleanly
      const existingChildId = parent.children.find(
        (cid) => currentMap[cid]?.word === word
      )
      if (existingChildId) {
        setCursorNodeId(existingChildId)
        setInspectedNodeId(existingChildId)
        return existingChildId
      }

      const newId = `n-${idCounterRef.current++}`
      const nextNode: CommittedTreeNode = {
        id: newId,
        parentId,
        word,
        origin,
        children: [],
        predictions: [],
      }

      const updatedMap: Record<string, CommittedTreeNode> = {
        ...currentMap,
        [parentId]: {
          ...parent,
          children: [...parent.children, newId],
        },
        [newId]: nextNode,
      }

      nodesRef.current = updatedMap
      setNodesMap(updatedMap)
      setCursorNodeId(newId)
      setInspectedNodeId(newId)

      const epoch = ++epochRef.current
      const fullText = `${PIECE_2_STARTER.text} ${getPathWords(updatedMap, newId).join(' ')}`
      const pred = await engine.predictNext(fullText)
      if (epoch !== epochRef.current) return newId

      setNodesMap((prev) => {
        const target = prev[newId]
        if (!target) return prev
        const next = { ...prev, [newId]: { ...target, predictions: pred.branches } }
        nodesRef.current = next
        return next
      })
      return newId
    },
    [engine]
  )

  const handleFastForward = useCallback(async () => {
    const startNode = nodesRef.current[cursorNodeId]
    const topBranch = startNode?.predictions[0]
    if (!topBranch) return

    const wordsToAdd = topBranch.fullContinuation.trim().split(/\s+/).filter(Boolean)
    if (wordsToAdd.length === 0) return

    setDraftWord('')
    let currentId = cursorNodeId
    for (const w of wordsToAdd) {
      currentId = await commitWordUnder(currentId, w, 'tab')
    }
    inputRef.current?.focus()
  }, [commitWordUnder, cursorNodeId])

  const handleInputChange = async (value: string) => {
    if (/\s/.test(value)) {
      const parts = value.split(/\s+/)
      const trailingPartial = value.endsWith(' ') ? '' : (parts.pop() ?? '')
      const wordsToCommit = parts.filter(Boolean)
      setDraftWord(trailingPartial)

      let currentId = cursorNodeId
      for (const w of wordsToCommit) {
        currentId = await commitWordUnder(currentId, w, 'typed')
      }
      return
    }
    setDraftWord(value)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault()
      void handleFastForward()
      return
    }
    if (e.key === 'Backspace' && draftWord === '' && cursorNodeId !== ROOT_ID) {
      e.preventDefault()
      // Move cursor up to parent WITHOUT deleting the saved branch from the tree
      const curr = nodesRef.current[cursorNodeId]
      if (!curr || !curr.parentId) return
      setCursorNodeId(curr.parentId)
      setInspectedNodeId(curr.parentId)
      setDraftWord(curr.word)
      return
    }
    if (e.key === 'Enter' && draftWord.trim()) {
      e.preventDefault()
      const w = draftWord.trim()
      setDraftWord('')
      void commitWordUnder(cursorNodeId, w, 'typed')
    }
  }

  // Start another essay path from the root while preserving all previous paths in the tree
  const handleNewPath = () => {
    setDraftWord('')
    setCursorNodeId(ROOT_ID)
    setInspectedNodeId(ROOT_ID)
    setPan({ x: 0, y: 0 })
    inputRef.current?.focus()
  }

  const handleClearTree = () => {
    const epoch = ++epochRef.current
    const fresh = createInitialTree()
    nodesRef.current = fresh
    setNodesMap(fresh)
    setCursorNodeId(ROOT_ID)
    setInspectedNodeId(ROOT_ID)
    setDraftWord('')
    setZoom(1)
    setPan({ x: 0, y: 0 })
    void engine.predictNext(PIECE_2_STARTER.text).then((res) => {
      if (epoch !== epochRef.current) return
      setNodesMap((prev) => ({
        ...prev,
        [ROOT_ID]: { ...prev[ROOT_ID], predictions: res.branches },
      }))
    })
    inputRef.current?.focus()
  }

  // Build & lay out the tidy non-overlapping tree
  const layout = useMemo(() => {
    const safeInspected = nodesMap[inspectedNodeId] ? inspectedNodeId : cursorNodeId
    const visibleRoot = buildVisibleTree(ROOT_ID, nodesMap, safeInspected, activePathSet)
    return layoutTree(visibleRoot)
  }, [nodesMap, inspectedNodeId, cursorNodeId, activePathSet])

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

  const savedBranchCount = useMemo(() => {
    return Object.values(nodesMap).filter((n) => n.id !== ROOT_ID && n.children.length === 0).length
  }, [nodesMap])

  return (
    <section className="workbench-shell" aria-label="Piece 2: Interactive Decision Tree">
      <div className="workbench-header">
        <h3 className="workbench-title">{PIECE_2_STARTER.topicLabel}</h3>
        <div className="workbench-header-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={handleNewPath}
            title="Start a new continuation from the starter paragraph while keeping previous paths saved in the tree"
          >
            <GitBranchPlus size={13} aria-hidden="true" />
            New path
          </button>
          <button type="button" className="btn-ghost" onClick={handleClearTree}>
            <RotateCcw size={13} aria-hidden="true" />
            Clear
          </button>
        </div>
      </div>

      {/* Minimal Composer */}
      <div className="essay-editor-card" onClick={() => inputRef.current?.focus()}>
        <div className="essay-flow">
          <span className="starter-prose">{PIECE_2_STARTER.text} </span>

          {activeWords.map((node) => (
            <span key={node.id}>
              <button
                type="button"
                className={`word-chip ${
                  node.origin === 'tab' ? 'word-chip-ai' : 'word-chip-human'
                } ${inspectedNodeId === node.id ? 'word-chip-selected' : ''}`}
                onClick={(e) => {
                  e.stopPropagation()
                  setInspectedNodeId(node.id)
                }}
              >
                {node.word}
              </button>{' '}
            </span>
          ))}

          <span className="inline-input-wrap">
            <input
              ref={inputRef}
              type="text"
              className="inline-word-input"
              value={draftWord}
              onChange={(e) => void handleInputChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={activeWords.length === 0 ? 'Continue writing…' : ''}
              aria-label="Continue writing the essay"
              size={Math.max(draftWord.length + 1, activeWords.length === 0 ? 16 : 2)}
            />
            {visibleGhostText && (
              <span className="ghost-suggestion" aria-live="polite">
                {visibleGhostText}
                <button
                  type="button"
                  className="tab-pill"
                  onClick={(e) => {
                    e.stopPropagation()
                    void handleFastForward()
                  }}
                >
                  Tab
                </button>
              </span>
            )}
          </span>
        </div>
      </div>

      {/* Dense Non-Overlapping Word-Node Decision Tree */}
      <div className={`tree-canvas-card ${expandedCanvas ? 'tree-canvas-expanded' : ''}`}>
        <div className="tree-toolbar">
          <div className="tree-toolbar-left">
            <span className="tree-toolbar-title">Decision Tree</span>
            <span className="tree-toolbar-sub">
              Click any node to inspect its predictions
              {savedBranchCount > 1 ? ` · ${savedBranchCount} paths saved` : ''}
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
            {/* Edges */}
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

            {/* Dense Single-Word Nodes */}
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