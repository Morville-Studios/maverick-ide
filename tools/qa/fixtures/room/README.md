# Room Studio browser fixtures

Amber and Azure are synthetic glTF 2.0 models created for this test from Maverick's MIT-licensed GLB test fixture. Each is a single skinned triangle with four named joints, idle and walk clips, and a distinct material, width and content hash. They contain no third-party art. They test import, playback, editing and export independently of any demo project. They do not measure production rendering quality or crowd performance.

SignalRun.ts is an original game input exercise loaded in the disposable Room game. Follow D, W, Space, A, S, Space. Release between cues. The halfway checkpoint survives incorrect input. Press Space after completion to restart. The Room simulation handles actor motion.

The pilot and its development registration share relay.mjs. The browser journey injects an incorrect checkpoint and runs a deterministic replay. The agent records a candidate issue with the failed revision, steps and observed state. The fixture simulates owner triage, applies and reverses a checked proposal, restores the rule manually and verifies the replay. Reopen Creation plan to inspect the issue history. Only the disposable game receives relay-test.mjs as tools/playtest.mjs. The synthetic tier manifest uses the two test meshes to exercise streaming and budget choices. It provides no production asset approval.

## Run the same pilot with a reviewed character build

Use a trusted Avatarium `avatarium.glb-build` version 1 delivery that you have permission to copy into a local test game and export for review. Obtain the reviewed manifest SHA-256 separately. On Windows run

```powershell
npm.cmd run verify:room -- --signal-run "D:\reviewed\manifest.json" "<reviewed lowercase SHA-256>"
```

The build must contain exactly two distinct gameplay GLBs in player then patrol order. Keep files beside the manifest with distinct names. Each GLB must fit the Studio's 47 MiB limit. The dialogue check needs two shared clips and the head, jaw and forearm_r bindings. When the player has a crowd tier the take also tests a variant swap with compatible motion. The standard synthetic run still checks adaptive streaming, replacement and portrait maps separately.

The command creates a fresh disposable game, checks the manifest digest, uses that game's Maverick cast entries and stages only the selected files outside the game. It checks both gameplay digests, actor assignments, the exported model bytes, checkpoint recovery, restart and playback. It leaves the original delivery untouched. The game and its local test build contain the selected gameplay models.

For this pilot only, the inspector keeps conventional motion names when present. If both idle and walk are absent and the complete crouch pair is present, the pilot binds crouch and crouchWalk. It uses sprint when run is absent. Missing jump clips stay empty. Inspect the saved actor bindings in Room Studio. These rules never run on existing games.

Open the logged game in Creation plan to inspect the proposed look, two pending asset records and the checkpoint issue. The project root contains [Signal Run instructions](SIGNAL-RUN.md), LICENSE-IDE.txt and CAST-REVIEW.json with the source revision, manifest digest and gameplay model identities. The web ZIP excludes the review file. No rights decisions are simulated for supplied characters. Keep the private delivery, licensing evidence and approved digest together for reproduction.
