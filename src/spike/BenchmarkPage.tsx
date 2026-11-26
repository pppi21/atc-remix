import { useState } from 'react'
import { AutoModelForCausalLM, AutoTokenizer, Tensor } from '@huggingface/transformers'
import { PIECE_2_STARTER } from '../content/prose'

interface SpikeCandidate {
  id: string
  modelId: string
  isInstruct: boolean
  device: 'webgpu' | 'wasm'
  dtype: 'q4f16' | 'q4' | 'fp16' | 'q8'
}

interface BranchResult {
  word: string
  prob: number
  continuation: string
}

interface SpikeResult {
  candidate: SpikeCandidate
  status: 'ok' | 'error'
  loadMs?: number
  top5Ms?: number
  ghostMs?: number
  all5Ms?: number
  logitsType?: string
  logitsDims?: number[]
  branches?: BranchResult[]
  error?: string
}

const CANDIDATES: SpikeCandidate[] = [
  { id: 'smol135-base-webgpu-q4f16', modelId: 'onnx-community/SmolLM2-135M-ONNX', isInstruct: false, device: 'webgpu', dtype: 'q4f16' },
  { id: 'smol135-base-webgpu-q4', modelId: 'onnx-community/SmolLM2-135M-ONNX', isInstruct: false, device: 'webgpu', dtype: 'q4' },
  { id: 'smol135-inst-webgpu-q4', modelId: 'onnx-community/SmolLM2-135M-Instruct-ONNX', isInstruct: true, device: 'webgpu', dtype: 'q4' },
  { id: 'smol360-inst-webgpu-q4', modelId: 'onnx-community/SmolLM2-360M-Instruct-ONNX', isInstruct: true, device: 'webgpu', dtype: 'q4' },
  { id: 'smol135-base-wasm-q4', modelId: 'onnx-community/SmolLM2-135M-ONNX', isInstruct: false, device: 'wasm', dtype: 'q4' },
]

function toNumberArray(tensor: any): number[] {
  const data = tensor.data
  const vocabSize = tensor.dims[tensor.dims.length - 1]
  const offset = data.length - vocabSize
  const out = new Array<number>(vocabSize)
  for (let i = 0; i < vocabSize; i++) {
    out[i] = Number(data[offset + i])
  }
  return out
}

function softmaxTopK(logits: number[], k: number): Array<{ id: number; prob: number }> {
  let maxVal = -Infinity
  for (let i = 0; i < logits.length; i++) {
    if (logits[i] > maxVal) maxVal = logits[i]
  }
  let sumExp = 0
  const exps = new Float64Array(logits.length)
  for (let i = 0; i < logits.length; i++) {
    const e = Math.exp(logits[i] - maxVal)
    exps[i] = e
    sumExp += e
  }
  const top: Array<{ id: number; prob: number }> = []
  for (let i = 0; i < logits.length; i++) {
    const prob = exps[i] / sumExp
    if (top.length < k || prob > top[top.length - 1].prob) {
      top.push({ id: i, prob })
      top.sort((a, b) => b.prob - a.prob)
      if (top.length > k) top.pop()
    }
  }
  return top
}

async function runSingleCandidate(
  candidate: SpikeCandidate,
  onLog: (line: string) => void
): Promise<SpikeResult> {
  try {
    onLog(`Loading ${candidate.modelId} (${candidate.device} / ${candidate.dtype})...`)
    const t0 = performance.now()
    const tokenizer = await AutoTokenizer.from_pretrained(candidate.modelId)
    const model = await AutoModelForCausalLM.from_pretrained(candidate.modelId, {
      device: candidate.device,
      dtype: candidate.dtype,
    })
    const loadMs = Math.round(performance.now() - t0)
    onLog(`Loaded in ${loadMs}ms`)

    // CRITICAL BPE rule: NO trailing space after sentence-ending punctuation!
    const promptText = candidate.isInstruct
      ? `<|im_start|>system\nYou are a college student continuing an essay in natural, plain prose.<|im_end|>\n<|im_start|>user\nContinue this essay about laptops in college lectures:<|im_end|>\n<|im_start|>assistant\n${PIECE_2_STARTER.text}`
      : PIECE_2_STARTER.text

    const encoded = tokenizer(promptText)
    const baseIds: bigint[] = Array.from(encoded.input_ids.data as BigInt64Array)

    // Stage A: Single forward pass for top-K next tokens (warmup + measure)
    const tTop5 = performance.now()
    const firstOut = await model(encoded)
    const logitsType = String(firstOut.logits.type)
    const logitsDims = Array.from(firstOut.logits.dims as ArrayLike<number>, Number)
    const lastLogits = toNumberArray(firstOut.logits)
    if (firstOut.past_key_values?.dispose) {
      await firstOut.past_key_values.dispose()
    }

    const rawTop = softmaxTopK(lastLogits, 24)
    const specialIds = new Set<number>([
      Number(tokenizer.eos_token_id ?? -1),
      Number(tokenizer.bos_token_id ?? -1),
      Number(tokenizer.pad_token_id ?? -1),
    ])

    const picked: Array<{ tokenId: number; text: string; prob: number }> = []
    const seen = new Set<string>()
    for (const item of rawTop) {
      if (specialIds.has(item.id)) continue
      const piece = tokenizer.decode([item.id], { skip_special_tokens: true })
      const trimmed = piece.trim()
      if (!trimmed || !/[a-zA-Z]/.test(trimmed)) continue
      const key = trimmed.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      picked.push({ tokenId: item.id, text: piece, prob: item.prob })
      if (picked.length >= 5) break
    }
    const top5Ms = Math.round(performance.now() - tTop5)
    onLog(`logits=${logitsType} dims=${JSON.stringify(logitsDims)} | top5 (${top5Ms}ms): ${picked.map((p) => `${p.text.trim()}(${Math.round(p.prob * 100)}%)`).join(', ')}`)

    // Stage B & C: Use model.generate() with greedy decoding for reliable KV-cache handling
    const rolloutBranch = async (firstTokenId: number): Promise<string> => {
      const seq = [...baseIds, BigInt(firstTokenId)]
      const inputIds = new Tensor('int64', BigInt64Array.from(seq), [1, seq.length])
      const attentionMask = new Tensor('int64', new BigInt64Array(seq.length).fill(1n), [1, seq.length])
      const output = await model.generate({
        input_ids: inputIds,
        attention_mask: attentionMask,
        max_new_tokens: 20,
        do_sample: false,
      })
      const fullSeq = Array.from((output as any).data as BigInt64Array).map(Number)
      const genIds = fullSeq.slice(baseIds.length)
      const rawText = tokenizer.decode(genIds, { skip_special_tokens: true }).trim()
      // Clip cleanly at first sentence end (. ? !)
      const m = rawText.match(/^[\s\S]*?[.!?](?=\s|$|["'])/)
      return (m ? m[0] : rawText).trim()
    }

    const branches: BranchResult[] = []
    const tAll = performance.now()
    let ghostMs = 0

    for (let i = 0; i < picked.length; i++) {
      const tB = performance.now()
      const fullSentence = await rolloutBranch(picked[i].tokenId)
      if (i === 0) {
        ghostMs = Math.round(performance.now() - tB)
        onLog(`Stage B (ghost #1): ${ghostMs}ms -> "${fullSentence}"`)
      }
      const firstWord = fullSentence.split(/\s+/)[0] ?? picked[i].text.trim()
      branches.push({
        word: firstWord,
        prob: picked[i].prob,
        continuation: fullSentence,
      })
    }
    const all5Ms = Math.round(performance.now() - tAll)
    onLog(`Stage C (all 5 branches): ${all5Ms}ms`)

    if (typeof (model as any).dispose === 'function') {
      await (model as any).dispose()
    }

    return { candidate, status: 'ok', loadMs, top5Ms, ghostMs, all5Ms, logitsType, logitsDims, branches }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    onLog(`ERROR (${candidate.id}): ${message}`)
    return { candidate, status: 'error', error: message }
  }
}

export function BenchmarkPage() {
  const [logs, setLogs] = useState<string[]>([])
  const [results, setResults] = useState<SpikeResult[]>([])
  const [running, setRunning] = useState(false)

  const appendLog = (line: string) => {
    setLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${line}`])
  }

  const runCandidate = async (c: SpikeCandidate) => {
    setRunning(true)
    const res = await runSingleCandidate(c, appendLog)
    setResults((prev) => [...prev.filter((r) => r.candidate.id !== c.id), res])
    setRunning(false)
  }

  const runAll = async () => {
    setRunning(true)
    setResults([])
    setLogs([])
    for (const c of CANDIDATES) {
      const res = await runSingleCandidate(c, appendLog)
      setResults((prev) => [...prev, res])
    }
    setRunning(false)
  }

  return (
    <main style={{ maxWidth: 960, margin: '32px auto', padding: '0 20px', fontFamily: 'DM Sans, sans-serif' }}>
      <h1>Piece 2 In-Browser Inference Spike</h1>
      <p style={{ color: '#555' }}>
        WebGPU available: <strong>{String(typeof navigator !== 'undefined' && 'gpu' in navigator)}</strong>
      </p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        <button type="button" disabled={running} onClick={() => void runAll()}>
          Run All Candidates
        </button>
        {CANDIDATES.map((c) => (
          <button key={c.id} type="button" disabled={running} onClick={() => void runCandidate(c)}>
            Run {c.id}
          </button>
        ))}
      </div>

      <h2>Results</h2>
      <pre id="spike-results-json" style={{ background: '#f4f4f2', padding: 12, borderRadius: 8, overflowX: 'auto', fontSize: 12 }}>
        {JSON.stringify(results, null, 2)}
      </pre>

      <h2>Log</h2>
      <pre style={{ background: '#1a1917', color: '#eee', padding: 12, borderRadius: 8, fontSize: 12, maxHeight: 280, overflowY: 'auto' }}>
        {logs.join('\n')}
      </pre>
    </main>
  )
}