# Runtime

Launch an entry with project module resolution, source mapping and explicit process exit semantics.

[Upstream responsibility](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/packages/compiler/core/run.mjs)

Export create(dependencies) returning methods run, dispose. Each takes one input object and optional context. Use the shared contracts module for wiring.

## Tests first

Run a local ESM entry with imports, verify arguments and nonzero exit and compare original error lines. Never launch an unreviewed program. Import the public API from ../src/runtime.mjs. Exercise failure as well as success. Independently assert public behavior with immutable fixtures. No post-hoc expected values from the candidate. A missing implementation must fail.

## Implementation

Use JavaScript ESM on Node 24. Own src/runtime.mjs. Honor the shared contracts module and use injected ports for other subsystems. Implement the behavior in the brief including the tested failure paths. Use no live network, ambient credentials, or reference implementation. Do not duplicate protocol definitions. Keep transitions deterministic and surface unsupported operations explicitly.
