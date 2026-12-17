# Compiler

Type-check and emit through unmodified TypeScript 6.0.3 with mapped source diagnostics.

[Upstream responsibility](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/packages/compiler/core/build.mjs)

Export create(dependencies) returning methods check, emit. Each takes one input object and optional context. Use the shared contracts module for wiring.

## Tests first

Differentially compare plain TS projects, exact diagnostic codes, declaration output and noEmitOnError with the official compiler. Import the public API from ../src/compiler.mjs. Exercise failure as well as success. Independently assert public behavior with immutable fixtures. No post-hoc expected values from the candidate. A missing implementation must fail.

## Implementation

Use JavaScript ESM on Node 24. Own src/compiler.mjs. Honor the shared contracts module and use injected ports for other subsystems. Implement the behavior in the brief including the tested failure paths. Use no live network, ambient credentials, or reference implementation. Do not duplicate protocol definitions. Keep transitions deterministic and surface unsupported operations explicitly.
