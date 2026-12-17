# Plugins

Export order(plugins) returning registered plugins in syntax then validation order. Within a phase honor before and after when named plugins are enabled. Reject duplicate names, syntax ownership and cycles.

[Reference](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/packages/compiler/core/project.mjs)

## Tests first

Test stable tie order, conflicting claims, cross-phase ordering and cycles.

## Implementation

Use check from ./contracts.mjs and stable dependency ordering. Never load a plugin from source text.
