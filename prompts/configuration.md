# Configuration

Resolve project-selected plugin packages and ordered configuration inheritance using explicit project paths.

[Upstream responsibility](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/packages/compiler/core/index.mjs)

Export create(dependencies) returning methods load, resolve. Each takes one input object and optional context. Use the shared contracts module for wiring.

## Tests first

Test a diamond of inherited configs, an extends cycle, duplicate syntax claims and a missing package. Report the original config path. Import the public API from ../src/configuration.mjs. Exercise failure as well as success. Independently assert public behavior with immutable fixtures. No post-hoc expected values from the candidate. A missing implementation must fail.

## Implementation

Use JavaScript ESM on Node 24. Own src/configuration.mjs. Honor the shared contracts module and use injected ports for other subsystems. Implement the behavior in the brief including the tested failure paths. Use no live network, ambient credentials, or reference implementation. Do not duplicate protocol definitions. Keep transitions deterministic and surface unsupported operations explicitly.
