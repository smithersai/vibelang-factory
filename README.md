> Read [.agents/skills/vibelang-factory/SKILL.md](.agents/skills/vibelang-factory/SKILL.md). Build VibeLang with a diagnostics-only compiler. Run both examples, show what changed and verify the difference.

# VibeLang Factory

A single-file compiler with ordered syntax and validation plugins, mapped diagnostics and real TypeScript checking.

## Run it

Use Git, Node 26.15.1 and Bun 1.4.5 to match GitHub CI.

```sh
bun install --frozen-lockfile --ignore-scripts
bun run verify
```

GitHub runs `bun run verify`. Smithers runs its two parts, `bun run test` and `bun run build`, as separate jobs. After installation `bun run verify` works offline, compiles the factory, runs its tests and replays both recorded examples without an author. Expect `Verified` before each demo. To rerun either example after compilation, use the corresponding command below.

```sh
node factory.mjs start
node factory.mjs start --product products/check.json
```

Each generated test file must run at least one passing test. Failures, skips and TODOs fail the unit gate. The reporter keeps the first failure and the runner's final failure count even when later tests print long logs. If verification stops, inspect the first failing command and the run directory printed under `.vibe`. For a failed gate, read `ci-report.json` there, fix the cause and rerun the checks.

The generated compiler uses unmodified TypeScript 6.0.3. The demo lowers a publish syntax form, emits JavaScript when allowed, and maps a type error back to its original offset. The independent gate compares valid output against TypeScript and checks phase order and invalid input.

| Profile | Actions | What is available |
| --- | ---: | --- |
| [Default](products/default.json) | 13 | Recorded and runnable offline |
| [check](products/check.json) | 13 | Changes three actions and shares ten |
| [vibelang architecture](products/repository.json) | 58 | 18 independent test requests ready, 18 implementations to author |

The recorded compiler accepts one virtual input and trusted in-process plugins. It omits project references, watch, editor and runtime integration. The factory host separately uses the earlier published VibeLang compiler for Factory.vibe.

## Build the wider architecture

[Browse the source-linked modules](docs/architecture.md) and edit the [Markdown prompts](prompts). Inspect the work before dispatching any author.

```sh
node factory.mjs build --product products/repository.json --interfaces
node factory.mjs plan --product products/repository.json --packets .vibe/requests
```

The first command replays the tested interface in isolation. The second exports ready requests without invoking a model. Follow [the author guide](docs/author.md) to supply answers and record them. An unfinished build fails CI. No repository-wide parity is claimed.

[Smithers graph](Factory.vibe) · [Acceptance checks](checks/accept.mjs) · [Provenance](NOTICE.md)

## Check regeneration against upstream

After installing dependencies and compiling the factory, point it at an existing [smithersai/vibelang](https://github.com/smithersai/vibelang) clone. Refresh the remote tracking branch first.

```sh
git -C ../vibelang fetch origin main
node tools/reproduce.mjs ../vibelang
```

This runs the recorded CI build twice in separate empty output directories. A changed, missing or additional generated source file fails the repeat check. The command saves both runs and a `comparison.json` in the printed evidence directory.

The report also compares exact relative paths and Git blob IDs against the fetched upstream commit. It includes recognized source and test extensions, excludes symlinks, dependency directories and local build caches, and lists every difference. Upstream code is never executed. Set `REQUIRE_SOURCE_PARITY=1` to exit with code 2 on any upstream source difference. Reproducing the recorded example alone does not establish full behavioral or source parity.

## Benchmark offline planning

After installing dependencies and running `bun run compile`, run `bun run bench` from the repository root.
It plans all 13 actions in `products/default.json` with the pinned `records.sha256` and checks every record.
The control (`separate`) verifies the directory before previewing. The CLI path (`combined`) verifies hits during preview and checks remaining entries before returning.
Both must produce identical rows with every action reused. No agent runs or files are generated.

The JSON reports wall and process CPU milliseconds per plan, including prompt and record reads but excluding runtime startup and output comparisons.
After a parity check and two warmup pairs, nine pairs alternate execution order. Compare medians and ranges on the same machine and Node version.
If verification fails, check that the product, prompts, records and digest come from the same revision.

## Tested examples

<!-- smithers:examples -->
- The comparison uses the fetched upstream revision and rejects a different repository. [Test](tests/reproduce.test.mjs#L32)
- Editing only a generated test changes the comparison even when the implementation is identical. [Test](tests/reproduce.test.mjs#L79)
<!-- tests 7757f3d82bdbfe261137e82c072f1c57a6ef144647ae69a0acb69af72e8d407a -->
<!-- /smithers:examples -->

[Refresh these examples](https://github.com/smithersai/action/blob/95e3ad4ecaf677af14df86ef0fbb9805ea0f3a03/docs/README.md) after changing a linked test.
