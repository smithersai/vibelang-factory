## Wire the repository

Keep all smoke-profile behavior in place.  Compose the supplied modules into one usable product, explicitly connect their dependencies and run their real entry points. Use JavaScript ESM on Node 24. Include no second implementation, canned responses or external dispatches. Do not claim compatibility with untested portions of upstream.

Exercise a cross-module scenario through the public entry point for every subsystem. Verify independent clients, failed initialization, cancellation or interrupted work, resource release, and restart where applicable. The module list follows.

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
