# MCP TypeScript SDK selection for Maverick IDE

Reviewed 28 December 2026. **Keep the approved v2.6.0 migration.** Maverick IDE now uses the split server and development client. We identified no Codex, Claude or Node requirement for the combined v1 package.

## Why the initial pin was misleading

The original selection checked the npm latest tag for the combined package and missed the package split. The [combined SDK](https://registry.npmjs.org/@modelcontextprotocol%2fsdk/latest) reports 1.32.3. The official [server](https://registry.npmjs.org/@modelcontextprotocol%2fserver/2.6.0) and [client](https://registry.npmjs.org/@modelcontextprotocol%2fclient/2.6.0) both report 2.6.0 as the stable release in the registry check. Both were published on December 17. The [upstream release policy](https://github.com/modelcontextprotocol/typescript-sdk#readme) identifies v2 as stable and promises fixes and security updates for v1 for at least six months after July 27, 2026. That minimum runs through January 27, 2027. The maintainers may extend support beyond that date.

The v1 prototype passed the official client's 25 tool checks and three workflows. The v2 migration adds modern discovery and preserves earlier initialization. npm audit reported zero known vulnerabilities in both lockfiles. Its dependency count fell from 140 to 60. A new empty IDE fixture passed npm ci and loaded both v2 packages. No speed or memory comparison was performed.

The official SDK client exercised all 28 tools and three workflows over child-process stdio. Protocol checks passed for 2026-07-28 and 2025-11-25. Codex CLI 0.167.2 negotiated 2025-06-18, so earlier negotiation remains important. Codex discovered eight tools with read-only access and twelve with write access. It called a subset to verify cross-project refusal, a reviewed source edit, readback and byte-exact undo. Claude Code 2.1.358 discovered the same eight read-only tools using both 2026-07-28 and 2025-11-25. Both tests used disposable projects and isolated configuration without model turns or paid provider calls.

## Protocol and clients

Use [serveStdio with one server factory per connection](https://ts.sdk.modelcontextprotocol.io/v2/migration/support-2026-07-28). Keep the default support for earlier handshakes. The v2 package alone cannot enable modern discovery when the adapter still connects directly to StdioServerTransport. The latter API only serves 2025-era clients. The dual entry supports both earlier initialization and 2026-07-28 discovery.

| Client | Upstream evidence | Acceptance status |
| --- | --- | --- |
| Codex CLI and IDE | [Local stdio](https://developers.openai.com/codex/mcp/) and [Codex conformance tests](https://github.com/openai/codex/blob/main/scripts/mcp_conformance/README.md) cover earlier and modern protocols. | CLI app-server passed both grant scopes. The IDE extension was not separately exercised. |
| Claude Code | [Anthropic documents](https://code.claude.com/docs/en/mcp) stdio discovery and earlier handshake negotiation. | The CLI bundled with the VS Code extension passed read-only discovery in default and legacy negotiation modes using the same runtime. No Claude model turn, editing, cancellation or extension UI test. |
| Claude Desktop | [Local MCP integrations](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop) are available. Specific host configuration and organization policy still apply. | Verify local launch and read-only discovery independently. Hosted connectors are outside this local stdio design. |

## Changes and verification

Set `MAVERICK_VERIFY_CLAUDE` to the absolute path of an installed Claude Code executable before running `npm run verify:mcp`. The [Claude probe](../tools/qa/claude-mcp.mjs) runs `mcp get` twice using temporary local configuration. It checks the server's test-only discovery receipts, compares tool names and rejects write or execute access. Discovery receipts remain separate from usage counts. No SDK downgrade is needed.

- The exact 2.6.0 server is an IDE dependency and the exact 2.6.0 client is a development dependency. Both require Node 20 or later. The IDE already requires a compatible Node release. Local stdio needs no HTTP or OAuth server.
- Following the [official upgrade guide](https://ts.sdk.modelcontextprotocol.io/v2/migration/upgrade-to-v2), tools/mcp.mjs registers tools/list and tools/call by method name, forwards ctx.mcpReq.signal and creates an independent registry per connection. tools/mcp-registry.mjs uses the SDK's fromJsonSchema adapter for input and output validation. The release checks cover the MCP package namespace.
- Run npm run verify:mcp for protocol checks. With Codex CLI on PATH set MAVERICK_VERIFY_CODEX=1 for the optional [Codex test](../tools/qa/codex-mcp.mjs). The test starts the app-server with a local configuration and a disposable thread. Use npm test to catch inventory drift. Confirm protocol revisions from test receipts.
- Keep the server in Maverick IDE. No SDK or server belongs in Maverick Engine or generated games. Avatarium and Cinemo can follow the same protocol, validation and grant conventions with independent servers, namespaces, releases and tests.

## Effect on generated games

All 13 standalone starter configurations built and played independently. Each matched its pre-migration 0.17.0 baseline for largest chunk, total JS and gzip bytes. Blank measured 351,665 / 1,071,409 / 297,203 bytes and Room measured 385,648 / 2,012,795 / 598,976 bytes in that order. No Vite chunk warning appeared. The engine remained pinned to Maverick 1.1.0. These are packaging and playback results. Runtime speed and memory were not benchmarked.

## Risk and rollback

The [upstream advisories](https://github.com/modelcontextprotocol/typescript-sdk/security/advisories) include cross-client isolation, HTTP request handling and OAuth issues. A local stdio deployment avoids the need to expose these HTTP services. The main local risks remain execution of trusted project code, filesystem access, powerful write grants, sensitive output and stale authorizations. Keep one project per process, use minimum grants, constrain paths, keep stdout protocol-only and keep usage receipts free of arguments and returned content.

If migration fails, disable the experimental MCP launch or restore the matching adapter, tests, inventory, manifest and lockfile from the previous IDE snapshot together. Recheck the supported versions before shipping any fallback. Game and engine pins require no rollback.
