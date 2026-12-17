# Editor

Provide virtual source snapshots and project-aware language-service operations with mapped positions.

[Upstream responsibility](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/packages/compiler/core/editor.mjs)

Export create(dependencies) returning methods open, query. Each takes one input object and optional context. Use the shared contracts module for wiring.

## Tests first

Check completion, hover, definition, rename and quick fixes on transformed identifiers. Close and reopen an unsaved file. Import the public API from ../src/editor.mjs. Exercise failure as well as success. Independently assert public behavior with immutable fixtures. No post-hoc expected values from the candidate. A missing implementation must fail.

## Implementation

Use JavaScript ESM on Node 24. Own src/editor.mjs. Honor the shared contracts module and use injected ports for other subsystems. Implement the behavior in the brief including the tested failure paths. Use no live network, ambient credentials, or reference implementation. Do not duplicate protocol definitions. Keep transitions deterministic and surface unsupported operations explicitly.
