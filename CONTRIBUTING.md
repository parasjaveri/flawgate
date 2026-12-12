# Contributing to FlawGate

Contributions are welcome — especially **new domain packs (`*.flawgate.json`)**, **parser edge-case fixes**, and **cross-provider benchmark runs**.

## Add a New Arena Without Writing JavaScript (5 Minutes)

FlawGate supports declarative JSON packs evaluated by our zero-`eval()` expression DSL (`core/dsl.mjs`) and validated against Draft 2020-12 JSON Schema (`schemas/flawgate-pack.schema.json`).

```bash
# 1. Scaffold a new pack
npx flawgate init-pack my-new-arena

# 2. Validate against the official schema & test cases
npx flawgate validate ./my-new-arena.flawgate.json

# 3. Run the full offline verification suite (60+ assertions)
npm test
```

## Engineering Standards

- **Zero runtime dependencies:** Do not add runtime packages to `dependencies` in `package.json`.
- **Edge-safe `core/`:** Keep `core/` 100% free of `node:fs`, `node:path`, or Node-only APIs so the exact same code runs in Node >=18, Cloudflare Workers, and Chrome Extensions.
- **Provenance & zero guessing:** Keep domain extraction in `core/extractors/` and shared routing in `core/parser.mjs`. New fields must attach snippets and refuse to guess unlabelled numbers.
- **Reproducible tests:** Every parser fix, DSL feature, or red-flag rule must include an offline assertion in `evals/run.mjs` (`npm test` must pass with 0 failures).
- **Conventional Commits:** Prefer `feat(...):`, `fix(...):`, `evals(...):`, `docs(...):`.

## Running Live Benchmarks

```bash
# Set your own provider API key locally (never commit keys!)
FLAWGATE_API_KEY="your-key" npm run eval:live
```
