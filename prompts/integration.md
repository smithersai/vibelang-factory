# Integration

Export compile(text,plugins=[]) returning {js,diagnostics} with each diagnostic carrying code, message and original offset. Use order and apply. Read target from settings.json.

[Reference](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/packages/compiler/core/build.mjs)

## Tests first

Test a custom syntax form, invalid type assignment after a length-changing edit and no emit on error.

## Implementation

Use pinned typescript 6.0.3 unmodified createProgram with one virtual input and default libs only. Resolve no external code. Emit ES modules only on success. Enable strict type checking.
