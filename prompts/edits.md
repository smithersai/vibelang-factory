# Edits

Export apply(text,edits,map=identity) producing {text,map} where map is an array mapping each output UTF-16 position including EOF to its original input position. Pin replacements to their start.

[Reference](https://github.com/smithersai/vibelang/tree/042095673dc4f8d3aa0517abac3d497dae801203/packages/compiler/core/source-maps.mjs)

## Tests first

Test overlapping edits, insertion, deletion, EOF, non-BMP strings and composition.

## Implementation

Validate ascending nonoverlapping ranges on the current source. Preserve original offsets across transforms.
