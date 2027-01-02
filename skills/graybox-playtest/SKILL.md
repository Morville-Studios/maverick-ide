---
name: graybox-playtest
description: Review a platform or exploration prototype and capture its production viewport.
---

Check maverick_ide.capabilities for the installed engine and browser grant.
Read maverick_ide.plan_game for the intended movement loop and accepted controls.
Use maverick_ide.inspect_project to find the player, obstacle and goal. Reuse the game's Maverick movement and collision rules. Check placeholder scale and rights before suggesting art.
With owner approval use maverick_ide.playtest on that revision. For a platform game approach an obstacle with ArrowRight and jump with Space if mapped. For exploration walk toward the first interaction. Start with an empty sequence if the game opens on a menu.
For a standard controller use keys=[] with the optional pad array. Each step sets buttons by standard index for 1–60 display frames. Send an empty button list to release and neutral controls with connected=false to disconnect. Limit the run to 64 steps and 360 frames. Label this synthetic browser input. Check the game's resulting state as well as reads. For deterministic tick assertions use the scenario-replay workflow.
Review the local PNG and counts. A visible canvas alone cannot prove the goal is reachable. Stop on errors or missing files, correct the scene or game rule through checked editing and repeat. Keep captures local unless the owner approves sharing.
