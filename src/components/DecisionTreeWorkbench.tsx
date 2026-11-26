import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CornerDownLeft,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { PIECE_2_STARTER } from '../content/prose'
import { mockTreeEngine, SAMPLE_WALKTHROUGH_STEPS } from '../data/mockTreeEngine'
import type { PredictionBranch, PredictorEngine, TreeWordNode } from '../types/project'

interface DecisionTreeWorkbenchProps {
  engine?: PredictorEngine
}

function normalizeWord(raw: string): string {
  return raw.toLowerCase().replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, '')
}

function formatProb(p: number): string {
  if (p < 0.01) return '<1%'
  return `${Math.round(p * 100)}%`
}

export function DecisionTreeWorkbench({ engine = mockTreeEngine }: DecisionTreeWorkbenchProps) {
  const [nodes, setNodes] = useState<TreeWordNode[]>([])
  const [rootBranches, setRootBranches] = useState<PredictionBranch[]>([])
  const [draftWord, setDraftWord] = useState('')
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [isPredicting, setIsPredicting] = useState(false)
  const [expandedCanvas, setExpandedCanvas] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [manualPanOffset, setManualPanOffset] = useState({ x: 0, y: 0 })

  const inputRef = useRef<HTMLInputElement | null>(null)
  const svgViewportRef = useRef<HTMLDivElement | null>(null)
  const draggingRef = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(null)
  const epochRef = useRef(0)

  const committedText = useMemo(
    () => nodes.map((n) => n.word).join(' '),
    [nodes]
  )

  const latestNode = nodes.length > 0 ? nodes[nodes.length - 1] : null
  const activeBranches = latestNode ? latestNode.branches : rootBranches
  const ghostBranch = activeBranches[0] ?? null

  // Ghost text responds cleanly even mid-word if the typed prefix matches the #1 branch word
  const visibleGhostText = useMemo(() => {
    if (!ghostBranch) return ''
    if (!draftWord) return ghostBranch.fullContinuation
    const lowerDraft = draftWord.toLowerCase()
    const lowerFull = ghostBranch.fullContinuation.toLowerCase()
    if (lowerFull.startsWith(lowerDraft)) {
      return ghostBranch.fullContinuation.slice(draftWord.length)
    }
    return ''
  }, [ghostBranch, draftWord])

  // Load initial top-5 predictions anchored at the end of the starter paragraph
  const initRootPredictions = useCallback(async () => {
    const epoch = ++epochRef.current
    const res = await engine.predictNext(PIECE_2_STARTER.text)
    if (epoch !== epochRef.current) return
    setRootBranches(res.branches)
    setIsPredicting(false)
  }, [engine])

  useEffect(() => {
    let active = true
    const epoch = ++epochRef.current
    void engine.predictNext(PIECE_2_STARTER.text).then((res) => {
      if (!active || epoch !== epochRef.current) return
      setRootBranches(res.branches)
    })
    return () => {
      active = false
    }
  }, [engine])

  // Expand whichever node the user clicked, defaulting to the latest node (or root)
  const inspectedId = selectedNodeId ?? (latestNode ? latestNode.id : 'root')

  // Derive auto-follow pan position from node count + user drag offset
  const autoPanX = -Math.max(0, nodes.length * 136 - 320)
  const pan = {
    x: autoPanX + manualPanOffset.x,
    y: manualPanOffset.y,
  }

  const commitSingleWord = useCallback(
    async (rawWord: string, currentNodes: TreeWordNode[], prevBranches: PredictionBranch[]) => {
      const word = rawWord.trim()
      if (!word) return currentNodes

      const norm = normalizeWord(word)
      const matchedIdx = prevBranches.findIndex((b) => normalizeWord(b.word) === norm)
      const matchedBranch = matchedIdx >= 0 ? prevBranches[matchedIdx] : null

      // Estimate off-script probability when user steps outside top 5
      let chosenProb = matchedBranch ? matchedBranch.probability : 0.006
      if (!matchedBranch) {
        let hash = 0
        for (let i = 0; i < norm.length; i++) hash = (hash * 31 + norm.charCodeAt(i)) % 97
        chosenProb = 0.002 + (hash % 18) / 1000
      }

      const newNodeId = `w-${currentNodes.length + 1}-${Date.now()}`
      const provisionalNode: TreeWordNode = {
        id: newNodeId,
        index: currentNodes.length,
        word,
        origin: matchedBranch ? 'human-top5' : 'human-offscript',
        chosenProbability: chosenProb,
        matchedRank: matchedBranch ? matchedIdx + 1 : null,
        fastForwardGroupId: null,
        branches: [],
        branchesLoading: true,
      }

      const nextNodes = [...currentNodes, provisionalNode]
      setNodes(nextNodes)
      setSelectedNodeId(null)

      const epoch = ++epochRef.current
      setIsPredicting(true)
      const fullText = `${PIECE_2_STARTER.text} ${nextNodes.map((n) => n.word).join(' ')}`
      const pred = await engine.predictNext(fullText)
      if (epoch !== epochRef.current) return nextNodes

      setNodes((prev) =>
        prev.map((n) =>
          n.id === newNodeId ? { ...n, branches: pred.branches, branchesLoading: false } : n
        )
      )
      setIsPredicting(false)
      return nextNodes
    },
    [engine]
  )

  const handleFastForward = useCallback(async () => {
    const branches = latestNode ? latestNode.branches : rootBranches
    const topBranch = branches[0]
    if (!topBranch) return

    const groupId = `ff-${Date.now()}`
    const wordsToAdd = topBranch.fullContinuation.trim().split(/\s+/).filter(Boolean)
    if (wordsToAdd.length === 0) return

    const epoch = ++epochRef.current
    setDraftWord('')
    setSelectedNodeId(null)
    setIsPredicting(true)

    let runningNodes = [...nodes]
    let runningBranches = branches

    // Add every fast-forwarded word as its own linked node along the AI path
    for (let i = 0; i < wordsToAdd.length; i++) {
      const w = wordsToAdd[i]
      const nodeId = `ff-${runningNodes.length + 1}-${Date.now()}-${i}`
      const topProb = i === 0 ? topBranch.probability : (runningBranches[0]?.probability ?? 0.32)

      const nextText = `${PIECE_2_STARTER.text} ${[...runningNodes.map((n) => n.word), w].join(' ')}`
      const nextPred = await engine.predictNext(nextText)
      if (epoch !== epochRef.current) return

      const ffNode: TreeWordNode = {
        id: nodeId,
        index: runningNodes.length,
        word: w,
        origin: 'ai-fastforward',
        chosenProbability: topProb,
        matchedRank: 1,
        fastForwardGroupId: groupId,
        branches: nextPred.branches,
        branchesLoading: false,
      }

      runningNodes = [...runningNodes, ffNode]
      runningBranches = nextPred.branches
    }

    setNodes(runningNodes)
    setIsPredicting(false)
    inputRef.current?.focus()
  }, [engine, latestNode, nodes, rootBranches])

  const handleInputChange = async (value: string) => {
    // Commit whenever user enters a trailing space (or pastes multiple words)
    if (/\s/.test(value)) {
      const parts = value.split(/\s+/)
      const trailingPartial = value.endsWith(' ') ? '' : (parts.pop() ?? '')
      const wordsToCommit = parts.filter(Boolean)
      setDraftWord(trailingPartial)

      let currNodes = nodes
      let currBranches = latestNode ? latestNode.branches : rootBranches
      for (const w of wordsToCommit) {
        currNodes = await commitSingleWord(w, currNodes, currBranches)
        const latestAfter = currNodes[currNodes.length - 1]
        if (latestAfter) {
          const fullText = `${PIECE_2_STARTER.text} ${currNodes.map((n) => n.word).join(' ')}`
          const pred = await engine.predictNext(fullText)
          currBranches = pred.branches
        }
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
    if (e.key === 'Backspace' && draftWord === '' && nodes.length > 0) {
      e.preventDefault()
      // Cleanly rewind the last word node back into the input for editing
      const popped = nodes[nodes.length - 1]
      const remaining = nodes.slice(0, -1)
      setNodes(remaining)
      setDraftWord(popped.word)
      setSelectedNodeId(null)
      return
    }
    if (e.key === 'Enter' && draftWord.trim()) {
      e.preventDefault()
      const w = draftWord.trim()
      setDraftWord('')
      void commitSingleWord(w, nodes, latestNode ? latestNode.branches : rootBranches)
    }
  }

  const handleReset = () => {
    epochRef.current++
    setNodes([])
    setDraftWord('')
    setSelectedNodeId(null)
    setZoom(1)
    setManualPanOffset({ x: 0, y: 0 })
    void initRootPredictions()
    inputRef.current?.focus()
  }

  const handleLoadExample = async () => {
    const epoch = ++epochRef.current
    setIsPredicting(true)
    setDraftWord('')
    setSelectedNodeId(null)

    const rootPred = await engine.predictNext(PIECE_2_STARTER.text)
    if (epoch !== epochRef.current) return
    setRootBranches(rootPred.branches)

    let runningNodes: TreeWordNode[] = []
    let runningBranches = rootPred.branches

    for (const step of SAMPLE_WALKTHROUGH_STEPS) {
      if (epoch !== epochRef.current) return
      if (step.type === 'human') {
        const norm = normalizeWord(step.word)
        const matchIdx = runningBranches.findIndex((b) => normalizeWord(b.word) === norm)
        const matched = matchIdx >= 0 ? runningBranches[matchIdx] : null
        const fullText = `${PIECE_2_STARTER.text} ${[...runningNodes.map((n) => n.word), step.word].join(' ')}`
        const pred = await engine.predictNext(fullText)
        if (epoch !== epochRef.current) return

        runningNodes.push({
          id: `ex-${runningNodes.length + 1}`,
          index: runningNodes.length,
          word: step.word,
          origin: matched ? 'human-top5' : 'human-offscript',
          chosenProbability: matched ? matched.probability : 0.005,
          matchedRank: matched ? matchIdx + 1 : null,
          fastForwardGroupId: null,
          branches: pred.branches,
        })
        runningBranches = pred.branches
      } else {
        const top = runningBranches[0]
        if (!top) continue
        const groupId = `ex-ff-${runningNodes.length}`
        const ffWords = top.fullContinuation.trim().split(/\s+/).filter(Boolean)
        for (let i = 0; i < ffWords.length; i++) {
          const w = ffWords[i]
          const fullText = `${PIECE_2_STARTER.text} ${[...runningNodes.map((n) => n.word), w].join(' ')}`
          const pred = await engine.predictNext(fullText)
          if (epoch !== epochRef.current) return

          runningNodes.push({
            id: `ex-ff-${runningNodes.length + 1}`,
            index: runningNodes.length,
            word: w,
            origin: 'ai-fastforward',
            chosenProbability: i === 0 ? top.probability : (runningBranches[0]?.probability ?? 0.31),
            matchedRank: 1,
            fastForwardGroupId: groupId,
            branches: pred.branches,
          })
          runningBranches = pred.branches
        }
      }
    }

    setNodes(runningNodes)
    setIsPredicting(false)
  }

  // Compute live stats
  const stats = useMemo(() => {
    const humanTyped = nodes.filter((n) => n.origin !== 'ai-fastforward').length
    const fastForwarded = nodes.filter((n) => n.origin === 'ai-fastforward').length
    const offScript = nodes.filter((n) => n.origin === 'human-offscript').length
    const ffPresses = new Set(nodes.map((n) => n.fastForwardGroupId).filter(Boolean)).size
    return { humanTyped, fastForwarded, offScript, ffPresses }
  }, [nodes])

  // SVG Layout geometry
  const nodeSpacing = 136
  const spineY = 205
  const rootX = 86

  const nodePositions = useMemo(() => {
    return nodes.map((node, i) => {
      const x = rootX + (i + 1) * nodeSpacing
      // Subtle vertical dip when the human steps outside AI's top 5 so divergence is visible
      const y = node.origin === 'human-offscript' ? spineY - 24 : spineY
      return { node, x, y }
    })
  }, [nodes])

  const inspectedAnchor = useMemo(() => {
    if (inspectedId === 'root') {
      return {
        id: 'root',
        word: '…by hand.',
        x: rootX,
        y: spineY,
        branches: rootBranches,
        node: null as TreeWordNode | null,
      }
    }
    const found = nodePositions.find((p) => p.node.id === inspectedId)
    if (found) {
      return {
        id: found.node.id,
        word: found.node.word,
        x: found.x,
        y: found.y,
        branches: found.node.branches,
        node: found.node,
      }
    }
    return {
      id: 'root',
      word: '…by hand.',
      x: rootX,
      y: spineY,
      branches: rootBranches,
      node: null as TreeWordNode | null,
    }
  }, [inspectedId, nodePositions, rootBranches])

  // Pan handlers on the SVG canvas
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-node-interactive="true"]')) return
    draggingRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      panX: manualPanOffset.x,
      panY: manualPanOffset.y,
    }
    ;(e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return
    const dx = (e.clientX - draggingRef.current.startX) / zoom
    const dy = (e.clientY - draggingRef.current.startY) / zoom
    setManualPanOffset({
      x: draggingRef.current.panX + dx,
      y: draggingRef.current.panY + dy,
    })
  }

  const handlePointerUp = () => {
    draggingRef.current = null
  }

  const branchOffsets = [-142, -72, 0, 72, 142]
  const svgWidth = Math.max(980, rootX + (nodes.length + 1) * nodeSpacing + 560)
  const svgHeight = 420

  return (
    <section className="workbench-shell" aria-label="Piece 2: Interactive Decision Tree">
      <div className="workbench-header">
        <div>
          <span className="eyebrow">Interactive Piece · The Decision Tree</span>
          <h3 className="workbench-title">{PIECE_2_STARTER.topicLabel}</h3>
        </div>
        <div className="workbench-header-actions">
          <span className="status-pill status-pill-wireframe">
            <Sparkles size={13} aria-hidden="true" />
            {engine.label}
          </span>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => void handleLoadExample()}
            disabled={isPredicting}
          >
            <Play size={13} aria-hidden="true" />
            Load example walkthrough
          </button>
          <button type="button" className="btn-ghost" onClick={handleReset}>
            <RotateCcw size={13} aria-hidden="true" />
            Reset
          </button>
        </div>
      </div>

      {/* Unified Editor Panel */}
      <div
        className="essay-editor-card"
        onClick={() => inputRef.current?.focus()}
      >
        <p className="editor-hint">{PIECE_2_STARTER.promptHint}</p>

        <div className="essay-flow">
          <span className="starter-prose">{PIECE_2_STARTER.text} </span>

          {nodes.map((node) => {
            const isSelected = inspectedId === node.id
            const originClass =
              node.origin === 'ai-fastforward'
                ? 'word-chip-ai'
                : node.origin === 'human-offscript'
                  ? 'word-chip-human-offscript'
                  : 'word-chip-human-top5'

            return (
              <span key={node.id}>
                <button
                  type="button"
                  className={`word-chip ${originClass} ${isSelected ? 'word-chip-selected' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    setSelectedNodeId((prev) => (prev === node.id ? null : node.id))
                  }}
                  title={
                    node.origin === 'ai-fastforward'
                      ? 'Fast-forwarded via Tab — click to inspect skipped branches'
                      : node.origin === 'human-offscript'
                        ? `Your choice (${formatProb(node.chosenProbability)} — outside AI top 5)`
                        : `Your choice (matched AI #${node.matchedRank}, ${formatProb(node.chosenProbability)})`
                  }
                >
                  {node.word}
                </button>{' '}
              </span>
            )
          })}

          <span className="inline-input-wrap">
            <input
              ref={inputRef}
              type="text"
              className="inline-word-input"
              value={draftWord}
              onChange={(e) => void handleInputChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={nodes.length === 0 ? 'Start typing here…' : ''}
              aria-label="Continue writing the essay"
              size={Math.max(draftWord.length + 1, nodes.length === 0 ? 18 : 2)}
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
                  title="Accept AI suggestion to end of sentence (Tab)"
                >
                  <kbd>Tab</kbd> fast-forward
                </button>
              </span>
            )}
          </span>
        </div>

        {/* Unobtrusive live legend + summary strip */}
        <div className="editor-footer-strip">
          <div className="legend-group">
            <span className="legend-item">
              <span className="legend-swatch swatch-human-offscript" />
              Your path (outside top 5)
            </span>
            <span className="legend-item">
              <span className="legend-swatch swatch-human-top5" />
              Your word (in AI top 5)
            </span>
            <span className="legend-item">
              <span className="legend-swatch swatch-ai" />
              AI fast-forward (<kbd>Tab</kbd>)
            </span>
          </div>
          <div className="live-stats">
            <span>
              <strong>{stats.humanTyped}</strong> typed
            </span>
            <span className="sep">·</span>
            <span>
              <strong>{stats.fastForwarded}</strong> fast-forwarded
              {stats.ffPresses > 0 ? ` (${stats.ffPresses} Tab)` : ''}
            </span>
            <span className="sep">·</span>
            <span>
              <strong>{stats.offScript}</strong> outside AI top 5
            </span>
          </div>
        </div>
      </div>

      {/* Unified Live & Always-Explorable Decision Tree */}
      <div className={`tree-canvas-card ${expandedCanvas ? 'tree-canvas-expanded' : ''}`}>
        <div className="tree-toolbar">
          <div className="tree-toolbar-left">
            <span className="tree-toolbar-title">
              Decision Tree
            </span>
            <span className="tree-toolbar-sub">
              {selectedNodeId
                ? `Inspecting “${inspectedAnchor.word}” · click any word node or return to latest`
                : 'Showing AI’s top 5 next-word branches from your latest word · click any earlier word to expand its 5 branches'}
            </span>
          </div>
          <div className="tree-toolbar-controls">
            {selectedNodeId && (
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => setSelectedNodeId(null)}
              >
                <CornerDownLeft size={13} aria-hidden="true" />
                Back to latest
              </button>
            )}
            <button
              type="button"
              className="btn-icon"
              onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))}
              aria-label="Zoom out"
              title="Zoom out"
            >
              <ZoomOut size={15} />
            </button>
            <span className="zoom-label">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              className="btn-icon"
              onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.15).toFixed(2)))}
              aria-label="Zoom in"
              title="Zoom in"
            >
              <ZoomIn size={15} />
            </button>
            <button
              type="button"
              className="btn-icon"
              onClick={() => setExpandedCanvas((v) => !v)}
              aria-label={expandedCanvas ? 'Compact tree height' : 'Expand tree height'}
              title={expandedCanvas ? 'Compact tree height' : 'Expand tree height'}
            >
              {expandedCanvas ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
          </div>
        </div>

        <div
          ref={svgViewportRef}
          className="tree-viewport"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <svg
            className="tree-svg"
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            style={{
              width: `${svgWidth}px`,
              height: `${svgHeight}px`,
              transform: `translate(${pan.x * zoom}px, ${pan.y * zoom}px) scale(${zoom})`,
              transformOrigin: '0 0',
            }}
          >
            {/* Spine edges connecting committed words */}
            {nodePositions.map((pos, idx) => {
              const prevX = idx === 0 ? rootX : nodePositions[idx - 1].x
              const prevY = idx === 0 ? spineY : nodePositions[idx - 1].y
              const midX = (prevX + pos.x) / 2
              const stroke =
                pos.node.origin === 'ai-fastforward'
                  ? '#D97706'
                  : pos.node.origin === 'human-offscript'
                    ? '#0E6262'
                    : '#44403C'

              return (
                <path
                  key={`edge-${pos.node.id}`}
                  d={`M ${prevX + 34} ${prevY} C ${midX} ${prevY}, ${midX} ${pos.y}, ${pos.x - 34} ${pos.y}`}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={pos.node.origin === 'ai-fastforward' ? 3 : 2.5}
                  strokeDasharray={pos.node.origin === 'ai-fastforward' ? '6 3' : undefined}
                />
              )
            })}

            {/* Compact tidy "+5" branch stubs on non-inspected earlier nodes */}
            {nodePositions.map(({ node, x, y }) => {
              if (node.id === inspectedAnchor.id) return null
              return (
                <g
                  key={`stub-${node.id}`}
                  data-node-interactive="true"
                  className="tree-stub-group"
                  onClick={() => setSelectedNodeId(node.id)}
                >
                  {[-26, -13, 13, 26].map((dy, j) => (
                    <path
                      key={j}
                      d={`M ${x} ${y + (dy > 0 ? 18 : -18)} Q ${x + 12} ${y + dy * 1.4}, ${x + 26} ${y + dy * 1.7}`}
                      fill="none"
                      stroke="#CBD5E1"
                      strokeWidth={1.25}
                    />
                  ))}
                  <text
                    x={x}
                    y={y + 52}
                    textAnchor="middle"
                    className="tree-stub-label"
                  >
                    +5 paths
                  </text>
                </g>
              )
            })}

            {/* Root anchor node */}
            <g
              data-node-interactive="true"
              className={`tree-node ${inspectedAnchor.id === 'root' ? 'tree-node-active' : ''}`}
              onClick={() => setSelectedNodeId(nodes.length > 0 ? 'root' : null)}
            >
              <rect
                x={rootX - 42}
                y={spineY - 18}
                width={84}
                height={36}
                rx={18}
                className="node-pill-root"
              />
              <text x={rootX} y={spineY + 4} textAnchor="middle" className="node-text-root">
                …by hand.
              </text>
            </g>

            {/* Committed word nodes along the spine */}
            {nodePositions.map(({ node, x, y }) => {
              const isActive = inspectedAnchor.id === node.id
              const pillWidth = Math.max(76, Math.min(120, node.word.length * 8.2 + 26))
              const pillClass =
                node.origin === 'ai-fastforward'
                  ? 'node-pill-ai'
                  : node.origin === 'human-offscript'
                    ? 'node-pill-human-offscript'
                    : 'node-pill-human-top5'

              return (
                <g
                  key={node.id}
                  data-node-interactive="true"
                  className={`tree-node ${isActive ? 'tree-node-active' : ''}`}
                  onClick={() => setSelectedNodeId(node.id === latestNode?.id ? null : node.id)}
                >
                  <rect
                    x={x - pillWidth / 2}
                    y={y - 18}
                    width={pillWidth}
                    height={36}
                    rx={18}
                    className={pillClass}
                  />
                  <text x={x} y={y + 4} textAnchor="middle" className="node-word-text">
                    {node.word.length > 13 ? `${node.word.slice(0, 12)}…` : node.word}
                  </text>
                  <text x={x} y={y - 25} textAnchor="middle" className="node-prob-caption">
                    {node.origin === 'ai-fastforward'
                      ? `Tab · ${formatProb(node.chosenProbability)}`
                      : node.origin === 'human-offscript'
                        ? `${formatProb(node.chosenProbability)} · yours`
                        : `#${node.matchedRank} · ${formatProb(node.chosenProbability)}`}
                  </text>
                </g>
              )
            })}

            {/* Expanded Top-5 Full-Sentence Branches from the inspected (or latest) word */}
            {inspectedAnchor.branches.map((branch, idx) => {
              const startX = inspectedAnchor.x + 42
              const startY = inspectedAnchor.y
              const branchX = startX + 86
              const branchY = Math.max(38, Math.min(svgHeight - 38, spineY + branchOffsets[idx]))
              const midX = (startX + branchX) / 2
              const isTop1 = idx === 0
              const isLatest = inspectedAnchor.id === (latestNode?.id ?? 'root')

              return (
                <g key={branch.id} className="tree-branch-item">
                  <path
                    d={`M ${startX} ${startY} C ${midX} ${startY}, ${midX} ${branchY}, ${branchX} ${branchY}`}
                    fill="none"
                    stroke={isTop1 ? '#D97706' : '#94A3B8'}
                    strokeWidth={isTop1 ? 2.4 : 1.5}
                    strokeOpacity={isTop1 ? 0.95 : 0.7}
                  />
                  <foreignObject
                    x={branchX + 4}
                    y={branchY - 26}
                    width={430}
                    height={54}
                  >
                    <div
                      className={`branch-card ${isTop1 ? 'branch-card-top1' : ''}`}
                      onClick={() => {
                        if (isTop1 && isLatest) void handleFastForward()
                      }}
                      title={branch.fullContinuation}
                    >
                      <span className="branch-prob">{formatProb(branch.probability)}</span>
                      <span className="branch-text">
                        <strong>{branch.word}</strong> {branch.restOfSentence}
                      </span>
                      {isTop1 && isLatest && (
                        <span className="branch-tab-tag">Tab</span>
                      )}
                    </div>
                  </foreignObject>
                </g>
              )
            })}
          </svg>
        </div>

        {/* Context note when inspecting an earlier node */}
        {inspectedAnchor.node && selectedNodeId && (
          <div className="node-inspector-bar">
            <span>
              At word #{inspectedAnchor.node.index + 1} (<strong>“{inspectedAnchor.node.word}”</strong>):
              {inspectedAnchor.node.origin === 'ai-fastforward'
                ? ' inserted by your Tab fast-forward. The 5 branches above show what the model predicted right after this word.'
                : inspectedAnchor.node.origin === 'human-offscript'
                  ? ` you stepped outside the model’s top 5 (${formatProb(inspectedAnchor.node.chosenProbability)}). Above are the 5 sentences the AI tried to steer toward next.`
                  : ` matched the model’s #${inspectedAnchor.node.matchedRank} prediction (${formatProb(inspectedAnchor.node.chosenProbability)}).`}
            </span>
          </div>
        )}
      </div>

      {committedText && (
        <span className="sr-only">Current continuation: {committedText}</span>
      )}
    </section>
  )
}