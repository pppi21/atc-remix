# Fast-Forward — ATC Remix Multimodal Website

ENGLWRIT 112 (UMass Amherst, Fall 2026) multimodal remix of *"Every Student Has the Same Ghostwriter"* by Leo Rodarte.

## Running Locally

```bash
npm install
npm run dev
```

To build a portable static bundle into `dist/`:

```bash
npm run build
npm run preview
```

## Where to Write the ~800 Words of Prose

All written prose slots live in `src/content/prose.ts` under `PROSE_SLOTS`. Fill in each slot's `draftText` field; the header displays the live total word count across all sections.

## Piece 2 In-Browser LLM Benchmark Spike

With `npm run dev` running, visit `http://localhost:5173/?spike=1` to benchmark candidate local ONNX models (`SmolLM2-135M`, `SmolLM2-135M-Instruct`, `SmolLM2-360M-Instruct`) on WebGPU and WASM.