# Maverick IDE engineering audit

## 2026-12-30 · 0.18.0 stabilization

Owner requested audit and corrective cleanup. Starting point `c7bade0d2d3bb0cb3000eafbd14d885c8452091a`, 96 modified paths, 28 untracked, none staged. Review includes the working tree. Windows x64, Node 22.12.0, npm 10.9.0 and Go 1.26.4. No dependency change or new release snapshot. The [roadmap](../ROADMAP.md) and [engine dispositions](../MAVERICK-1.2.md#consumer-review) retain the existing product boundaries and acceptance criteria.

### Findings in remediation order

Maverick IDE owns all three. High confidence. No finding depends on an engine release.

| ID | Severity, likelihood, effort | Evidence and effect | Correction and acceptance |
| --- | --- | --- | --- |
| IDE-018-01 | Medium, high, small | `tools/qa/codex-mcp.mjs:verifyCodex` allocated a fresh home on every call without releasing it. Claude setup preceded its cleanup block. A client close error in `tools/qa/mcp.mjs` could skip hub shutdown. Windows reproduced EBUSY on the first real client run. | Scope configuration, receipts and setup to `withClientHome`. Retry only transient removal errors for at most 12 seconds between attempts, checking directory identity each time. Preserve both causes on failure. Use `closeResources` for client and hub. Require success, setup failure, one simulated lock, failed client close and real stdio discovery with no new retained homes. |
| IDE-018-02 | Medium, medium, small | Nine Studio project modules separately implemented file lookup, SHA-256 revisions and Base64 writes. Divergent byte conversions and error handling risked drift between authoring workflows. | Reuse `tools/editor/managed-project.mjs` from asset, audio, behavior, code, font, map, object, sprite and UI projects. Preserve optional read errors and expose the original cause on required reads. Encode map and object JSON as UTF-8 explicitly. Verify byte views, Unicode, empty and multi-chunk input, permissions, stale revisions, editor journeys and game builds. |
| IDE-018-03 | Low, high, small | README and `docs/engineering/STUDIO-CHECKS.md` both described ten checks. `tools/qa/studio-smoke.mjs` dispatches eleven including cleanup. The README sent hub users to the prior guide. | Route to the current workspace and [Studio checks](../engineering/STUDIO-CHECKS.md). The runner defines membership. Compare its names to the guide and executed probes. Keep old reports dated and historical. |
| IDE-018-04 | Medium, intermittent, small | `tools/browser-session.mjs:close` timed out on the synthetic cinematic fixture during a concurrent MCP run. The browser had stopped. Waiting for Node’s close event left the parent relying on writer shutdown. | Release the discovery pipes after the child has stopped, retaining the close deadline, profile checks and process audit. Recheck the MCP cinematic fixture, client cleanup and Studio probes. |

### Evidence and decisions

- Traced folder reads through save bundles to checked writes, CLI and hub grants, origin validation in `server.mjs`, MCP receipts, recovery, test subprocesses and CI. Reused the existing file handles, [byte encoding](https://developer.mozilla.org/en-US/docs/Web/API/Window/btoa), temporary scope and [child lifecycle](https://nodejs.org/api/child_process.html). A separate utility package or new module delivery path would add installation or fixture copying without changing the format. Retain the required-file wrapper because optional reads need [distinct failure types](https://developer.mozilla.org/en-US/docs/Web/API/FileSystemDirectoryHandle/getFileHandle).
- The Studio `*-project.mjs` set went from 88,572 to 83,512 bytes, with 119 fewer lines across ten files. This measures source maintenance only. Runtime speed was not benchmarked. The largest Studio sources were Behavior (39,814 bytes), Map (37,294) and Room (35,506). No size-only splits.
- Excluded vendor code, generated content and binaries from those source counts. Regenerate the 758,388-byte wizard input only through `tools/qa/sync-project-wizard-template.mjs` with an explicit CLI artifact. The [MIT source inventory](../source-map.json) records upstream provenance. Among 69 image, audio, font, model and archive paths (18,871,313 bytes), 52 distinct digests were observed. The largest duplicate, Kung Fu's title, has separate original and managed IDs referenced by the manifest and generated registration. Preserve independently editable fixture paths. This review does not grant media redistribution rights.
- Preserved historical scripts referencing the former combined checkout. Their [original paths and replacement checks](../engineering/STUDIO-CHECKS.md#historical-scripts) are documented. No change to schemas, undo, migration, motion, rendering or game runtime. The [physical and creative checks](../ROADMAP.md#cin-motion-01) still require matched playback and separate owner review.
- The 31 older `.artifacts/codex-check-*` folders predate this run. Their retention status is unknown. Leave them with the workspace owner until evidence retention and ownership are confirmed. The IDE reviewer retains this batch's ignored logs and Studio screenshots/ZIP until review. The failed run's isolated fixture was released after ownership and process checks.
- [Node 22.12 process lifecycle](https://github.com/nodejs/node/blob/v22.12.0/doc/api/child_process.md#event-close) distinguishes exit from close when pipes are shared. The launcher already waits for exit. Explicitly release its two parent handles after that wait. Increasing the timeout alone leaves handle ownership ambiguous. The exact writer behind the original delay was not identified.

### Repeat review of IDE-017

The original rows below preserve their assessment-time state. Locally verified 01 through hub revocation and same-ID reopen, 02 through content replacement, 03 through workspace draft preservation, 04 through shared export, 06 against the live SDK inventory and 07 through portrait history and disposal. For 05 the lock-based CI matrix passed locally. Hosted execution remains pending. Human workflow adoption and GPU memory qualification remain separate.

### Verification and limits

IDE-018-01 through 04 are **Verified** for the local checks below. The Windows file lock and browser close timeout occurred in separate attempts. The final serial reruns passed. Concurrent stress reliability remains unproven.

- Ran the 15 [CI commands](../../.github/workflows/ci.yml) on the installed lockfile with cached dependencies. `npm test` passed 144 tests with zero skips after adding the lock and failed-shutdown regressions. All five IDE journeys, `test:pilots`, `verify:workspace`, `verify:delivery`, `verify:player`, `verify:room-starter` and `verify:starters` passed. The 13 independent production playback results and all three JavaScript byte counts per variant matched the [prior verification](../STABILIZATION-018.md#local-verification-snapshot).
- After the pipe fix repeated `npm run verify:mcp`, `npm run test:studios` and `npm run verify:room` serially. Used Edge 159, `MAVERICK_VERIFY_CODEX=1` and `MAVERICK_VERIFY_CLAUDE` pointing to the installed Claude Code 2.1.358 executable. Codex 0.167.2 discovered 8 read-only and 12 write-enabled tools and reversed the checked edit exactly. Claude discovered 8 read-only tools in both protocol modes. The SDK exercised 29 tools and 3 workflows. The synthetic cinematic and all 11 Studio checks passed. Post-run scans found no remaining test-owned processes, profiles or game fixtures.
- `npm audit` reported zero known vulnerabilities. No live security testing, external model calls, dependency upgrades or hosted CI. Compared the guide's command names with the runner and checked local Markdown destinations and headings in ten active entry points. Removed the stale count from two places and linked the upcoming motion review to the physical acceptance requirements. Project-level owner rules remain authoritative. No independent art or physical approval inferred.
- Review scale from 0 (missing) to 2 (demonstrated), with 1 for partial evidence. Ownership and reuse 2, maintenance 2, reading cost 1 (historical routes still require context), verification 1 (local Windows coverage only). No automatic retirement of older tools or compatibility readers.

## 2026-12-28 · 0.17.0 development

Reviewed HEAD `56b77d1` with 22 tracked changes, 33 untracked inputs and no staged files at inspection. This review covers the IDE and disposable fixtures on Windows x64, Node 22.12.0, npm 10.9.0, Go 1.26.4 and Edge 159. The [roadmap](../ROADMAP.md) and AGENTS.md assign runtime behavior to Maverick. Studio controls, project writes, local workflow orchestration and export remain IDE responsibilities. No engine, Avatarium or Cinemo changes.

Inspected Git scope, manifests, CI, file sizes, service entry points, runtime imports, write paths and tests. The 758,388-byte wizard template is generated input with historical CLI parity checks. Excluding generated and binary assets, the largest Studio sources include Behavior (39,814 bytes), Map (37,294) and Room (30,520). Retain the historical readers and default entry points. Room now has independent concerns worth separating. Sizes alone do not justify removals.

| ID | Severity / confidence / state | Evidence and effect | Recommendation and verification |
| --- | --- | --- | --- |
| IDE-017-01 | High / high / Implemented | `tools/workspace.mjs` close releases the active Vite server. `tools/mcp-registry.mjs` scopes by filesystem identity. A separately started MCP process has no link to a hub session ending. Changes could continue after closing the editor. | Bind hub-attached sessions to a revocable lease. Test close, stale session, same-ID reopen and independent explicitly scoped CLI behavior. |
| IDE-017-02 | High / high / Implemented | `tools/creation.cjs` context hashes the project manifest only. `tools/creation-records.cjs` verifies an asset during approval but an old approval remains visible after independent file replacement. | Surface changed hashes and invalidate acceptance on revised content. Test an asset replacement with no manifest edit and reject approval until re-reviewed. |
| IDE-017-03 | Medium / high / Implemented | `tools/editor/creation.js` renders all forms after one operation. Unrelated draft input may be cleared, and a preview arriving after further edits may display stale values. | Track form-specific drafts and preview generation. Test pending plan, editing another field, cancel, Apply and refresh. Preserve unrelated drafts. |
| IDE-017-04 | Medium / high / Implemented | `tools/mcp-registry.mjs` export_build and `tools/delivery.mjs` deliver both call the build and ZIP helpers but differ in output receipts and preflight. `tools/editor/ide-export.cjs` scans exported names and references. | Consolidate checked delivery prerequisites and recording across UI and MCP. Preserve each existing download shape. Test stale revisions, distinct destinations and identical web content. |
| IDE-017-05 | Medium / high / Implemented | `.github/workflows/ci.yml` installs via npm install and omits new workspace, player, MCP and delivery checks. Current command coverage relies on local execution. | Use the committed lock and add supported release checks, with host/tool requirements explicit. Inspect CI configuration and run corresponding local commands. Hosted success requires an actual authorized workflow run. |
| IDE-017-06 | Medium / high / Implemented | `tools/mcp-registry.mjs` exposes only registered operations and `tools/mcp.mjs` records minimal receipts. The workflow skill inventory and sunset checks described in AI-MCP-SKILLS remain incomplete. | Generate a versioned inventory from live schemas and skill files. Reject drift and exercise an independent client and recovery workflow. |
| IDE-017-07 | Low / medium / Implemented | `tools/editor/room-studio.js` now coordinates textures, sidecar history, staging and graphics. Some lifetime handling relies on pagehide. | Move portrait-specific state and ownership into a focused module. Exercise reopen, release, failed texture loads and memory after repeated edits. |

## Checks and limitations

The workspace, MCP, delivery, generated starter, pilot, Room and Studio scripts were inspected during implementation. The focused checks include stale scene and inverse proposals, SDK stdio discovery and cancellation, wrong-root rejection, Win32 launcher content digests, material reopen, static worker disposal and draw counts. The new npm SDK installation reported zero known vulnerabilities. This does not certify all dependencies or project code. No repository lint command is declared. All 15 local commands ran successfully during the audit. See the [development record](../WORKSPACE-017.md) for later changes and technical scope. Hardware, native Linux/macOS, hosted CI, partner services, artist approval and full end-to-end UAT are separate evidence.

## Decision log

- 2026-12-28. Initial assessment. Prioritize IDE-017-01 through IDE-017-06 before the lower-risk Room module split. All seven findings subsequently approved. No retirement or external integration is authorized by this audit.

- 2026-12-28. Owner approved IDE-017-01 through IDE-017-07, starting with session and data integrity.

## Verification of the approved batch

- 01. Workspace tests cover stale leases and a same-ID reopen. The SDK client successfully read a linked project and was denied after close. A separately granted CLI session remains independent.
- 02. The creation tests replace approved bytes with the same manifest and require new rights review. Approved downstream stages reopen for review.
- 03. Browser workspace QA kept an issue draft through a brief submission and an applied proposal. Refresh discarded the draft after confirmation.
- 04. Studio, delivery and MCP call the same checked web build. The UI returns an archive digest and revision, MCP records the ZIP digest and packaged targets verify file hashes. Repeat all three paths after changes to the shared service.
- 05. The workflow uses npm ci and the local command matrix, including Go for native packaging. Hosted CI has not run in this workspace.
- 06. The registry and skill inventory drift check and the independent SDK client passed. Skill execution and real user adoption need separate evidence. See [inventory lifecycle](../AI-MCP-SKILLS.md).
- 07. Room playback, material reopening and history passed in browser QA. The cache regression keeps undo and redo references and releases abandoned entries after 100 replacements. This test counts disposals. GPU memory on representative hardware remains unmeasured.
