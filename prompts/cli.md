# Cli

Expose project builds, checking, watch, running and editor startup with stable diagnostics and exit codes.

[Upstream responsibility](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/packages/compiler/bin)

Export create(dependencies) returning methods parse, main. Each takes one input object and optional context. Use the shared contracts module for wiring.

## Tests first

Exercise help, invalid flags, missing config and noEmit; compare human and machine diagnostics and separate stdout from stderr. Import the public API from ../src/cli.mjs. Exercise failure as well as success. Independently assert public behavior with immutable fixtures. No post-hoc expected values from the candidate. A missing implementation must fail.

## Implementation

Use JavaScript ESM on Node 24. Own src/cli.mjs. Honor the shared contracts module and use injected ports for other subsystems. Implement the behavior in the brief including the tested failure paths. Use no live network, ambient credentials, or reference implementation. Do not duplicate protocol definitions. Keep transitions deterministic and surface unsupported operations explicitly.
