# Architecture and validation

The links pin the upstream responsibilities used to write the prompts. The assembly target is a modular reimplementation. It does not reproduce the upstream directory layout.

## Required upstream comparisons

Compare diagnostics, spans, declarations and emitted bytes against unmodified TypeScript on vanilla projects. Exercise plugin conflicts, project references, no-emit, source maps, incremental watch equivalence and LSP operations.

## [vibelang](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203)

Use `node factory.mjs plan --product products/repository.json`. The contract covers the following additional modules. Each feature owns a Markdown brief, a test file and an implementation. The [contract](../prompts/choices/contracts-repository.md) is shared across these lanes. Integration reads the actual emitted modules.

| Prompt | Responsibility | Source |
| --- | --- | --- |
| [configuration](../prompts/configuration.md) | Resolve project-selected plugin packages and ordered configuration inheritance using explicit project paths. | [packages/compiler/core/index.mjs](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/packages/compiler/core/index.mjs) |
| [ordering](../prompts/ordering.md) | Construct phase-specific plugin order with before and after constraints and stable tie-breaking. | [packages/compiler/core/index.mjs](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/packages/compiler/core/index.mjs) |
| [transform](../prompts/transform.md) | Apply plugin edits in the current source coordinates and retain the edit history for downstream diagnostics. | [packages/compiler/core/index.mjs](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/packages/compiler/core/index.mjs) |
| [mapping](../prompts/mapping.md) | Compose source positions and output mappings through transforms, JS emission and declarations. | [packages/compiler/core/source-maps.mjs](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/packages/compiler/core/source-maps.mjs) |
| [project](../prompts/project.md) | Load tsconfig, references, paths and project plugins without mutating upstream TypeScript. | [packages/compiler/core/project.mjs](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/packages/compiler/core/project.mjs) |
| [compiler](../prompts/compiler.md) | Type-check and emit through unmodified TypeScript 6.0.3 with mapped source diagnostics. | [packages/compiler/core/build.mjs](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/packages/compiler/core/build.mjs) |
| [incremental](../prompts/incremental.md) | Maintain project and plugin invalidation state in watch mode. Rebuild the minimal affected graph. | [packages/compiler/core/watch.mjs](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/packages/compiler/core/watch.mjs) |
| [runtime](../prompts/runtime.md) | Launch an entry with project module resolution, source mapping and explicit process exit semantics. | [packages/compiler/core/run.mjs](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/packages/compiler/core/run.mjs) |
| [register](../prompts/register.md) | Expose opt-in Node registration hooks and isolate them from normal project imports. | [packages/compiler/core/run-register.mjs](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/packages/compiler/core/run-register.mjs) |
| [external](../prompts/external.md) | Resolve package entrypoints, exports and external resources without rewriting built-ins. | [packages/compiler/core/run-external.mjs](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/packages/compiler/core/run-external.mjs) |
| [editor](../prompts/editor.md) | Provide virtual source snapshots and project-aware language-service operations with mapped positions. | [packages/compiler/core/editor.mjs](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/packages/compiler/core/editor.mjs) |
| [lsp](../prompts/lsp.md) | Implement an editor protocol adapter with document versions, cancellation, diagnostics and incremental updates. | [packages/compiler/core/editor-server.mjs](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/packages/compiler/core/editor-server.mjs) |
| [cli](../prompts/cli.md) | Expose project builds, checking, watch, running and editor startup with stable diagnostics and exit codes. | [packages/compiler/bin](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/packages/compiler/bin) |
| [scaffold](../prompts/scaffold.md) | Create minimal reproducible projects with explicit plugin choices and offline no-install mode. | [packages/create-vibelang](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/packages/create-vibelang) |
| [editors](../prompts/editors.md) | Expose thin editor configuration adapters that delegate compiler behavior to the language server. | [editors](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/editors) |

## Tested examples

<!-- smithers:examples -->
- The comparison uses the fetched upstream revision and rejects a different repository. [Test](../tests/reproduce.test.mjs#L32)
- Editing only a generated test changes the comparison even when the implementation is identical. [Test](../tests/reproduce.test.mjs#L79)
<!-- tests 7757f3d82bdbfe261137e82c072f1c57a6ef144647ae69a0acb69af72e8d407a -->
<!-- /smithers:examples -->
