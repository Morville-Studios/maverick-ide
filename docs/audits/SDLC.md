# Maverick IDE engineering audit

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
