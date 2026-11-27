import type { ModelStatus, PredictionBranch } from '../types/project'

type WorkerOutMessage =
  | {
      type: 'status'
      phase: 'loading' | 'ready' | 'error'
      progress?: number
      backend?: 'local-webgpu' | 'local-wasm'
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

type StatusListener = (status: ModelStatus) => void
type PartialCallback = (branches: PredictionBranch[], done: boolean) => void

export interface PredictionRequestHandle {
  cancel: () => void
}

class LocalLlmEngine {
  private worker: Worker | null = null
  private status: ModelStatus = { phase: 'idle' }
  private statusListeners = new Set<StatusListener>()
  private nextRequestId = 1
  private activeCallback: { requestId: number; onUpdate: PartialCallback } | null = null

  private ensureWorker(): Worker {
    if (this.worker) return this.worker
    const w = new Worker(new URL('../workers/llmWorker.ts', import.meta.url), {
      type: 'module',
    })
    w.addEventListener('message', (ev: MessageEvent<WorkerOutMessage>) => {
      const msg = ev.data
      if (msg.type === 'status') {
        this.status = {
          phase: msg.phase,
          progress: msg.progress,
          backend: msg.backend,
          modelLabel: msg.modelLabel,
          error: msg.error,
        }
        for (const fn of this.statusListeners) fn(this.status)
        return
      }

      if (msg.type === 'partial') {
        if (this.activeCallback && this.activeCallback.requestId === msg.requestId) {
          this.activeCallback.onUpdate(msg.branches, msg.done)
          if (msg.done) {
            this.activeCallback = null
          }
        }
        return
      }

      if (msg.type === 'error') {
        if (this.activeCallback && this.activeCallback.requestId === msg.requestId) {
          this.activeCallback = null
        }
      }
    })
    w.addEventListener('error', (err) => {
      this.status = {
        phase: 'error',
        error: err.message || 'Worker failed to start',
      }
      for (const fn of this.statusListeners) fn(this.status)
    })
    this.worker = w
    return w
  }

  public getStatus(): ModelStatus {
    return this.status
  }

  public subscribeStatus(listener: StatusListener): () => void {
    this.statusListeners.add(listener)
    listener(this.status)
    return () => {
      this.statusListeners.delete(listener)
    }
  }

  public warmup(): void {
    const w = this.ensureWorker()
    if (this.status.phase === 'idle') {
      w.postMessage({ type: 'init' })
    }
  }

  public predictProgressive(
    essayText: string,
    onUpdate: PartialCallback
  ): PredictionRequestHandle {
    const w = this.ensureWorker()
    const requestId = this.nextRequestId++
    this.activeCallback = { requestId, onUpdate }
    w.postMessage({ type: 'predict', requestId, essayText })

    return {
      cancel: () => {
        if (this.activeCallback?.requestId === requestId) {
          this.activeCallback = null
        }
        w.postMessage({ type: 'cancel', requestId })
      },
    }
  }
}

export const localLlmEngine = new LocalLlmEngine()