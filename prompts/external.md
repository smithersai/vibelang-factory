# External

Resolve package entrypoints, exports and external resources without rewriting built-ins.

[Upstream responsibility](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/packages/compiler/core/run-external.mjs)

Export create(dependencies) returning methods resolve, load. Each takes one input object and optional context. Use the shared contracts module for wiring.

## Tests first

Test conditional exports, missing entries, native modules and a forbidden project escape. Never download missing dependencies. Import the public API from ../src/external.mjs. Exercise failure as well as success. Independently assert public behavior with immutable fixtures. No post-hoc expected values from the candidate. A missing implementation must fail.

## Implementation

Use JavaScript ESM on Node 24. Own src/external.mjs. Honor the shared contracts module and use injected ports for other subsystems. Implement the behavior in the brief including the tested failure paths. Use no live network, ambient credentials, or reference implementation. Do not duplicate protocol definitions. Keep transitions deterministic and surface unsupported operations explicitly.
