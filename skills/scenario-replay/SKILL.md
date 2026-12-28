---
name: scenario-replay
description: Reproduce a local Maverick game issue using a registered development scenario.
---

Read maverick_ide.capabilities. Request execution access only for a trusted project. Inspect maverick_ide.list_scenarios for the current revision, version and bounds.
Use maverick_ide.run_scenario with an existing scenario, declared values and a deterministic seed. Compare results and record the first divergent step, engine and game revisions. Stop if the version differs or inputs exceed bounds.
Repeat from a clean scenario. Never edit player saves or install a test handler in a game build. Record any unresolved result for the owner and omit private data.
