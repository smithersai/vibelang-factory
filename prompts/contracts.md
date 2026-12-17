# Contracts

Define check(plugin) returning the plugin after validation. Shape {name,phase:syntax or validation,forms?:string[],before?:string[],after?:string[],transform(source):Edit[]}. Each Edit is {start,end,text} in UTF-16.

[Reference](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/packages/compiler/core)

## Tests first

Exercise invalid plugin names, phases and non-function transforms.

## Implementation

Implement check with strict validation.
