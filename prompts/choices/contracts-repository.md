## Repository interfaces

Preserve the core API above. Additionally publish independently compilable signatures, value types, error contracts and host ports for every subsystem below, using JavaScript ESM on Node 24. No implementation bodies for these subsystems belong in the contract. Test that each public port is defined. Test-only doubles must never escape their tests. The public reference is [this pinned tree](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203).

- configuration (src/configuration.mjs) — Resolve project-selected plugin packages and ordered configuration inheritance using explicit project paths.
- ordering (src/ordering.mjs) — Construct phase-specific plugin order with before and after constraints and stable tie-breaking.
- transform (src/transform.mjs) — Apply plugin edits in the current source coordinates and retain the edit history for downstream diagnostics.
- mapping (src/mapping.mjs) — Compose source positions and output mappings through transforms, JS emission and declarations.
- project (src/project.mjs) — Load tsconfig, references, paths and project plugins without mutating upstream TypeScript.
- compiler (src/compiler.mjs) — Type-check and emit through unmodified TypeScript 6.0.3 with mapped source diagnostics.
- incremental (src/incremental.mjs) — Maintain project and plugin invalidation state in watch mode. Rebuild the minimal affected graph.
- runtime (src/runtime.mjs) — Launch an entry with project module resolution, source mapping and explicit process exit semantics.
- register (src/register.mjs) — Expose opt-in Node registration hooks and isolate them from normal project imports.
- external (src/external.mjs) — Resolve package entrypoints, exports and external resources without rewriting built-ins.
- editor (src/editor.mjs) — Provide virtual source snapshots and project-aware language-service operations with mapped positions.
- lsp (src/lsp.mjs) — Implement an editor protocol adapter with document versions, cancellation, diagnostics and incremental updates.
- cli (src/cli.mjs) — Expose project builds, checking, watch, running and editor startup with stable diagnostics and exit codes.
- scaffold (src/scaffold.mjs) — Create minimal reproducible projects with explicit plugin choices and offline no-install mode.
- editors (src/editors.mjs) — Expose thin editor configuration adapters that delegate compiler behavior to the language server.

## Public operations

Expose ports, a frozen object mapping each module name to its required method names. Export connect(modules) validating the complete registry, binding method receivers and exposing only declared methods. Reject missing APIs at composition. Each feature module exports create(dependencies) returning that interface. Methods accept a single input object and an optional context. Test the contract with isolated functions.

- configuration — load, resolve
- ordering — validate, sort
- transform — apply, compose
- mapping — toSource, toGenerated
- project — load, resolve
- compiler — check, emit
- incremental — invalidate, rebuild
- runtime — run, dispose
- register — install, reset
- external — resolve, load
- editor — open, query
- lsp — dispatch, shutdown
- cli — parse, main
- scaffold — create, validate
- editors — configure, detect
