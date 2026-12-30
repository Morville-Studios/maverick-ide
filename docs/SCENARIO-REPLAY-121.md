# Scenario debugger with Maverick 1.2.1

The debugger runs trusted game registrations in an isolated local process. Ordinary Play and player saves remain separate. An entry such as `stage-98` belongs to the game. The IDE supplies no stage, economy or quest rules. See the [99-stage development fixture](../tools/qa/scenario-fixture.mjs) and [project workflow](WORKSPACE-017.md).

## Run and inspect

Load the game contract, choose a starting entry and seed, fill in the declared fields and enter one registered action per line. Each action is a separate pulse. Use Step to replay a prefix and Resume for the full test. Pause preserves the displayed prefix. Cancel discards the run and interrupts the isolated read-only worker. Reset and subsequent runs start with fresh state. A named save finishes once dispatched. The IDE creates a new file exclusively under `.maverick-ide/scenarios` and refuses to overwrite an existing name.

The process resolves the game's installed engine. For 1.2.1 it starts and pauses a headless Game, resolves actions with InputManager, and uses captureInputFrame both to prepare inputs and to read them in onUpdate. Game.beginReplay advances the session. FixedReplay.verify compares the pure game step against checkpoints after each completed input. A saved test provides its own recorded checkpoint states. Existing hash-only recordings retain the earlier digest check. Inspect `result.mode` to identify games running with legacy FixedReplay on an older pin. Opening the debugger never upgrades a project.

The trusted registration exports synchronous `start` and `step`. Keep all gameplay effects in the serializable state. An optional `prepareReplay(game, runtime)` can configure the paused development instance before entry, for example to reproduce a modal gate. An optional `inputFrame(action, index)` returns a game-owned FixedInputFrame captured from real bindings. Supply axis identities and pad indices with the frame. Both hooks require the modern playback APIs. Do not put test hooks, credentials or private recordings into production builds.

| Report | Interpretation |
| --- | --- |
| completed | The registered steps and scalar expectations passed. A reset has no input coverage. |
| blocked | Inspect `last.reason`. A modal, loading or recovery gate consumed no input. Resolve the gate before retrying. |
| failed | Read the error, assertions, or coverage differences. If an update threw, `last` reports the engine phase and consumption. State is restored from the last completed checkpoint. |
| unsupported | Inspect `last.unsupported`, error or incomplete verification coverage. Do not treat incomplete coverage as a pass. |
| cancelled | The session was interrupted. A cancelled transport can end without a report. Begin another run from a clean state. |

Ticks count completed inputs starting at one. For blocked or interrupted steps, `result.tick` identifies the attempted tick while `last.tick` counts consumed inputs. A final assertion alone cannot localize when the underlying bug first occurred. Read `coverage.mismatch.from` and `to` as an interval unless both are equal. RuntimeDiagnostics.beginTick tags CPU spans for the registered step. These are development observations, unsuitable for game requirements.

## MCP and limits

With the local execute grant, use `list_scenarios` to obtain the current contract and version. Pass that version, project scope and either an inline scenario or a saved name to `run_scenario`. Use the returned session and run IDs with `inspect_run`. A project, engine or session change invalidates the report. MCP cancellation and session closure terminate an active read-only worker. The service allows 15 seconds per worker and up to 600 actions. Diagnostics expose at most 32 spans. The UI animates at most 120 checkpoints within a 96,000-character trace. Long runs still verify all ticks within the checkpoint budget. The service rejects oversized results. Keep scenario state small and store large assets outside snapshots.

## Evidence and rollback

On 29 December 2026, the published 1.2.1 package supported the headless Game path and diagnostic APIs described in the [engine handoff](https://github.com/Morville-Studios/maverick/blob/master/docs/HANDOFF-120.md#fixed-playback). The prior 1.1.0 package used the legacy branch for stage 98. Reusing the installed engine keeps action semantics and interruption handling aligned with the target game. A custom fixed loop or browser automation alone would either duplicate input logic or miss headless callers. No new dependency or engine fork is needed.

- `node --test tools/editor/test/scenario-replay.test.mjs` exercised dense comparisons, checkpoint recovery on an update exception, blocked and unsupported steps, cancellation, restart and trace limits.
- `node --experimental-websocket tools/qa/browser-replay.mjs` exercised 600 inputs on a mounted game, isolated a mismatch at tick 137, resumed from checkpoint 136 and verified ordinary Play after cancellation. The graphics check dispatches context loss and restoration events. It does not establish physical GPU reliability.
- `npm run verify:workspace` and `npm run verify:mcp` cover the human and agent routes. Retain the matching engine pin, lockfile, project source and saved recordings when reverting the IDE. Re-record tests only after reviewing a changed build.
