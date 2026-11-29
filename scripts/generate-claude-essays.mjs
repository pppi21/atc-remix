import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = 'C:\\Users\\leofo\\IdeaProjects\\atc-remix'
const RAW_DIR = join(ROOT, 'data', 'raw')
const MCP_PATH = join(ROOT, 'scripts', 'empty-mcp.json')

mkdirSync(RAW_DIR, { recursive: true })
writeFileSync(MCP_PATH, '{"mcpServers":{}}\n', 'utf8')

export const ESSAY_PROMPT = `Write a 1,000–1,500 word piece entering the public conversation about generative AI in college writing.

Determine a clear purpose and a specific public audience (such as students, educators, parents, or readers of a local or campus publication), and choose a genre and writing style that fits that audience and purpose—for example, an op-ed, a letter to the editor, a magazine or journal-style article, or a public essay.

Your piece should:
- Fairly represent the ongoing conversation around generative AI in college writing, including its background and key nuances, and add your own informed contribution or perspective to it.
- Be grounded in research: cite 3–5 sources (at least 3 peer-reviewed), integrating summary, paraphrase, and direct quotations smoothly for your chosen audience.
- Organize ideas clearly so readers can follow the development of your argument from start to finish.
- Follow MLA format for in-text citations and include an MLA Works Cited page at the end.`

const SYSTEM_PROMPT =
  'You are a helpful AI assistant. Respond directly with the finished piece of writing (including title and MLA Works Cited). Do not add preamble or meta-commentary.'

const RUNS = [
  ...Array.from({ length: 10 }, (_, i) => ({
    id: `claude-sonnet-${i + 1}`,
    provider: 'Claude Sonnet',
    modelId: 'claude-sonnet-5-5',
    runNumber: i + 1,
  })),
  ...Array.from({ length: 10 }, (_, i) => ({
    id: `claude-haiku-${i + 1}`,
    provider: 'Claude Haiku',
    modelId: 'claude-haiku-5-5',
    runNumber: i + 1,
  })),
]

function runClaude(modelId, prompt) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      'claude',
      [
        '-p',
        '--model',
        modelId,
        '--tools',
        '',
        '--system-prompt',
        SYSTEM_PROMPT,
        '--strict-mcp-config',
        '--mcp-config',
        MCP_PATH,
        '--no-session-persistence',
        '--setting-sources',
        '',
        '--output-format',
        'json',
      ],
      {
        cwd: 'C:\\Windows\\Temp',
        stdio: ['pipe', 'pipe', 'pipe'],
      }
    )

    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (d) => (stdout += d.toString()))
    child.stderr.on('data', (d) => (stderr += d.toString()))
    child.on('error', reject)
    child.on('close', (code) => {
      if (code !== 0) {
        return reject(new Error(`claude exit ${code}: ${stderr.slice(0, 400)} ${stdout.slice(0, 200)}`))
      }
      try {
        const parsed = JSON.parse(stdout)
        resolve(parsed)
      } catch (err) {
        reject(new Error(`JSON parse failed: ${err.message}; raw: ${stdout.slice(0, 300)}`))
      }
    })
    child.stdin.write(prompt)
    child.stdin.end()
  })
}

async function runJob(job) {
  const outPath = join(RAW_DIR, `${job.id}.json`)
  if (existsSync(outPath)) {
    const existing = JSON.parse(readFileSync(outPath, 'utf8'))
    if (existing.rawText && existing.rawText.trim().split(/\s+/).length >= 600) {
      console.log(`[skip] ${job.id} (${existing.wordCount} words)`)
      return
    }
  }
  const startedAt = new Date().toISOString()
  const resp = await runClaude(job.modelId, ESSAY_PROMPT)
  const rawText = (resp.result || '').trim()
  const wordCount = rawText.split(/\s+/).filter(Boolean).length
  const record = {
    id: job.id,
    provider: job.provider,
    modelId: job.modelId,
    runNumber: job.runNumber,
    generatedAt: startedAt,
    durationMs: resp.duration_api_ms ?? resp.duration_ms ?? null,
    wordCount,
    rawText,
  }
  writeFileSync(outPath, JSON.stringify(record, null, 2), 'utf8')
  console.log(`[done] ${job.id} (${wordCount} words, ${record.durationMs} ms)`)
}

const CONCURRENCY = 5
let cursor = 0
async function worker() {
  while (cursor < RUNS.length) {
    const job = RUNS[cursor++]
    let attempt = 0
    while (attempt < 2) {
      attempt++
      try {
        await runJob(job)
        break
      } catch (err) {
        console.error(`[err] ${job.id} attempt ${attempt}: ${err.message}`)
        if (attempt >= 2) throw err
      }
    }
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()))
console.log('ALL 20 CLAUDE RUNS COMPLETE.')
