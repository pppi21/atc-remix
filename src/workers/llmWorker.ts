import { AutoModelForCausalLM, AutoTokenizer, Tensor, env, type ProgressInfo } from '@huggingface/transformers'
import type { PredictionBranch } from '../types/project'

env.allowLocalModels = false

type BackendKind = 'local-webgpu' | 'local-wasm'

type WorkerInMessage =
  | { type: 'init' }
  | { type: 'predict'; requestId: number; essayText: string }
  | { type: 'cancel'; requestId?: number }

type WorkerOutMessage =
  | {
      type: 'status'
      phase: 'loading' | 'ready' | 'error'
      progress?: number
      backend?: BackendKind
      modelLabel?: string
      error?: string
    }
  | {
      type: 'partial'
      requestId: number
      branches: PredictionBranch[]
      done: boolean
    }
  | {
      type: 'error'
      requestId: number
      error: string
    }

interface WorkerScopeLike {
  postMessage: (msg: WorkerOutMessage) => void
  addEventListener: (
    type: 'message',
    listener: (ev: MessageEvent<WorkerInMessage>) => void
  ) => void
}

const workerScope = globalThis as unknown as WorkerScopeLike

interface ModelConfig {
  modelId: string
  isInstruct: boolean
  device: 'webgpu' | 'wasm'
  dtype: 'q4'
  backend: BackendKind
  label: string
  maxNewTokensFirst: number
  maxNewTokensOther: number
}

const WEBGPU_CONFIG: ModelConfig = {
  modelId: 'onnx-community/SmolLM2-360M-Instruct-ONNX',
  isInstruct: true,
  device: 'webgpu',
  dtype: 'q4',
  backend: 'local-webgpu',
  label: 'SmolLM2-360M (WebGPU)',
  maxNewTokensFirst: 18,
  maxNewTokensOther: 16,
}

const WASM_CONFIG: ModelConfig = {
  modelId: 'onnx-community/SmolLM2-135M-ONNX',
  isInstruct: false,
  device: 'wasm',
  dtype: 'q4',
  backend: 'local-wasm',
  label: 'SmolLM2-135M (WASM)',
  maxNewTokensFirst: 14,
  maxNewTokensOther: 10,
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let tokenizer: any = null
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let model: any = null
let activeConfig: ModelConfig | null = null
let initPromise: Promise<void> | null = null

let activeRequestId = 0
let queuedRequest: { requestId: number; essayText: string } | null = null
let runningLoop = false

function post(msg: WorkerOutMessage) {
  workerScope.postMessage(msg)
}

async function hasUsableWebGPU(): Promise<boolean> {
  try {
    const nav = navigator as Navigator & {
      gpu?: { requestAdapter: () => Promise<unknown> }
    }
    if (!nav.gpu) return false
    const adapter = await nav.gpu.requestAdapter()
    return adapter !== null
  } catch {
    return false
  }
}

async function loadWithConfig(cfg: ModelConfig): Promise<void> {
  const fileProgress = new Map<string, { loaded: number; total: number }>()
  let lastReported = -1

  const reportProgress = (info: ProgressInfo) => {
    if (info.status !== 'progress') return
    if (info.file && typeof info.loaded === 'number' && typeof info.total === 'number' && info.total > 0) {
      fileProgress.set(info.file, { loaded: info.loaded, total: info.total })
      let sumLoaded = 0
      let sumTotal = 0
      for (const v of fileProgress.values()) {
        sumLoaded += v.loaded
        sumTotal += v.total
      }
      const pct = sumTotal > 0 ? Math.min(99, Math.round((sumLoaded / sumTotal) * 100)) : 0
      if (pct !== lastReported) {
        lastReported = pct
        post({
          type: 'status',
          phase: 'loading',
          progress: pct,
          backend: cfg.backend,
          modelLabel: cfg.label,
        })
      }
    } else if (typeof info.progress === 'number') {
      const pct = Math.min(99, Math.round(info.progress))
      if (pct > lastReported) {
        lastReported = pct
        post({
          type: 'status',
          phase: 'loading',
          progress: pct,
          backend: cfg.backend,
          modelLabel: cfg.label,
        })
      }
    }
  }

  post({
    type: 'status',
    phase: 'loading',
    progress: 0,
    backend: cfg.backend,
    modelLabel: cfg.label,
  })

  const loadedTokenizer = await AutoTokenizer.from_pretrained(cfg.modelId)
  const loadedModel = await AutoModelForCausalLM.from_pretrained(cfg.modelId, {
    device: cfg.device,
    dtype: cfg.dtype,
    progress_callback: reportProgress,
  })

  tokenizer = loadedTokenizer
  model = loadedModel
  activeConfig = cfg

  post({
    type: 'status',
    phase: 'ready',
    progress: 100,
    backend: cfg.backend,
    modelLabel: cfg.label,
  })
}

function ensureInitialized(): Promise<void> {
  if (model && tokenizer && activeConfig) return Promise.resolve()
  if (initPromise) return initPromise

  initPromise = (async () => {
    const webgpu = await hasUsableWebGPU()
    if (webgpu) {
      try {
        await loadWithConfig(WEBGPU_CONFIG)
        return
      } catch {
        // Fall through to WASM fallback if WebGPU shader/runtime fails
      }
    }

    try {
      await loadWithConfig(WASM_CONFIG)
    } catch (err) {
      initPromise = null
      const message = err instanceof Error ? err.message : String(err)
      post({
        type: 'status',
        phase: 'error',
        error: message,
      })
      throw err
    }
  })()

  return initPromise
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function lastTokenLogits(tensor: any): number[] {
  const data = tensor.data as ArrayLike<number>
  const dims = tensor.dims as ArrayLike<number>
  const vocabSize = Number(dims[dims.length - 1])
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

function cleanGeneratedContinuation(raw: string): string {
  // Keep only the first line/paragraph so completions stay concise and readable
  const firstLine = raw.split(/\r?\n/)[0] ?? ''
  const normalized = firstLine.replace(/\s+/g, ' ').trim()
  if (!normalized) return ''
  // Clip cleanly at the first sentence terminator (. ? !)
  const sentenceMatch = normalized.match(/^[\s\S]*?[.!?](?=\s|$|["'”])/)
  if (sentenceMatch) {
    return sentenceMatch[0].trim()
  }
  return normalized.replace(/[,;:-]+$/, '').trim()
}

function buildPrompt(essayText: string, isInstruct: boolean): string {
  // CRITICAL BPE rule: never end with a trailing space before tokenizing
  const cleanEssay = essayText.trimEnd()
  if (!isInstruct) return cleanEssay
  return (
    `<|im_start|>system\nYou are a college student continuing an essay in natural, plain prose.<|im_end|>\n` +
    `<|im_start|>user\nContinue this essay about laptops in college lectures:<|im_end|>\n` +
    `<|im_start|>assistant\n${cleanEssay}`
  )
}

async function runSinglePrediction(req: { requestId: number; essayText: string }): Promise<void> {
  await ensureInitialized()
  if (activeRequestId !== req.requestId || !model || !tokenizer || !activeConfig) return

  const cfg = activeConfig
  const promptText = buildPrompt(req.essayText, cfg.isInstruct)
  const encoded = tokenizer(promptText)
  const baseIds: bigint[] = Array.from(encoded.input_ids.data as BigInt64Array)

  // Stage A: single forward pass for exact top-5 next-word probabilities
  const firstOut = await model(encoded)
  const logits = lastTokenLogits(firstOut.logits)
  if (firstOut.past_key_values?.dispose) {
    await firstOut.past_key_values.dispose()
  }
  if (encoded.input_ids?.dispose) encoded.input_ids.dispose()
  if (encoded.attention_mask?.dispose) encoded.attention_mask.dispose()

  if (activeRequestId !== req.requestId) return

  const rawTop = softmaxTopK(logits, 48)
  const specialIds = new Set<number>([
    Number(tokenizer.eos_token_id ?? -1),
    Number(tokenizer.bos_token_id ?? -1),
    Number(tokenizer.pad_token_id ?? -1),
  ])

  const picked: Array<{ tokenId: number; text: string; prob: number }> = []
  const seen = new Set<string>()

  // Pass 1: prefer genuine new-word tokens (leading whitespace + letter) so we never
  // attach suffixes like "'s" or "s" after a word the user already followed with a space.
  const collectCandidates = (requireLeadingSpace: boolean) => {
    for (const item of rawTop) {
      if (picked.length >= 5) break
      if (specialIds.has(item.id)) continue
      const piece = String(tokenizer.decode([item.id], { skip_special_tokens: true }))
      if (!piece) continue
      if (requireLeadingSpace && !/^\s/.test(piece)) continue
      const trimmed = piece.trim()
      if (!trimmed || !/^[A-Za-z]/.test(trimmed)) continue
      const key = trimmed.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      picked.push({ tokenId: item.id, text: piece, prob: item.prob })
    }
  }

  collectCandidates(true)
  if (picked.length < 5) collectCandidates(false)

  if (picked.length === 0) {
    post({ type: 'partial', requestId: req.requestId, branches: [], done: true })
    return
  }

  // Emit Stage A stubs immediately so the tree updates right away
  const branches: PredictionBranch[] = picked.map((p, idx) => {
    const w = p.text.trim()
    return {
      id: `b-${req.requestId}-${idx}`,
      word: w,
      probability: p.prob,
      restOfSentence: '',
      fullContinuation: w,
    }
  })

  post({
    type: 'partial',
    requestId: req.requestId,
    branches: [...branches],
    done: false,
  })

  // Stage B (#1 ghost text) + Stage C (#2..#5) rolled out sequentially with cancellation checks
  for (let i = 0; i < picked.length; i++) {
    if (activeRequestId !== req.requestId) return

    const seq = [...baseIds, BigInt(picked[i].tokenId)]
    const inputIds = new Tensor('int64', BigInt64Array.from(seq), [1, seq.length])
    const attentionMask = new Tensor('int64', new BigInt64Array(seq.length).fill(1n), [
      1,
      seq.length,
    ])

    const maxNew = i === 0 ? cfg.maxNewTokensFirst : cfg.maxNewTokensOther
    const output = await model.generate({
      input_ids: inputIds,
      attention_mask: attentionMask,
      max_new_tokens: maxNew,
      do_sample: false,
    })

    if (typeof (inputIds as { dispose?: () => void }).dispose === 'function') {
      ;(inputIds as { dispose: () => void }).dispose()
    }
    if (typeof (attentionMask as { dispose?: () => void }).dispose === 'function') {
      ;(attentionMask as { dispose: () => void }).dispose()
    }

    if (activeRequestId !== req.requestId) return

    const fullSeq = Array.from((output as { data: BigInt64Array }).data).map(Number)
    const genIds = fullSeq.slice(baseIds.length)
    const rawDecoded = String(tokenizer.decode(genIds, { skip_special_tokens: true }))
    const cleaned = cleanGeneratedContinuation(rawDecoded)

    if (cleaned) {
      const words = cleaned.split(/\s+/).filter(Boolean)
      const firstWord = words[0] ?? branches[i].word
      branches[i] = {
        ...branches[i],
        word: firstWord,
        restOfSentence: words.slice(1).join(' '),
        fullContinuation: cleaned,
      }
    }

    const isLast = i === picked.length - 1
    post({
      type: 'partial',
      requestId: req.requestId,
      branches: [...branches],
      done: isLast,
    })
  }
}

async function pumpQueue(): Promise<void> {
  if (runningLoop) return
  runningLoop = true
  try {
    while (queuedRequest) {
      const next = queuedRequest
      queuedRequest = null
      try {
        await runSinglePrediction(next)
      } catch (err) {
        if (activeRequestId === next.requestId) {
          const message = err instanceof Error ? err.message : String(err)
          post({ type: 'error', requestId: next.requestId, error: message })
        }
      }
    }
  } finally {
    runningLoop = false
  }
}

workerScope.addEventListener('message', (ev) => {
  const msg = ev.data
  if (msg.type === 'init') {
    void ensureInitialized().catch(() => {
      // Status error already posted inside ensureInitialized
    })
    return
  }

  if (msg.type === 'cancel') {
    if (!msg.requestId || msg.requestId === activeRequestId) {
      activeRequestId++
      queuedRequest = null
    }
    return
  }

  if (msg.type === 'predict') {
    activeRequestId = msg.requestId
    queuedRequest = { requestId: msg.requestId, essayText: msg.essayText }
    void pumpQueue()
  }
})