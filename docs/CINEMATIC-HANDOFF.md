# Local cinematic handoff

This experimental Maverick IDE input contract follows the [orchestration plan](MCP-ORCHESTRATION-CONTRACT.md). The [CI delivery](../tools/qa/cinematic-fixture.mjs) is synthetic. A local Cinemo MP4 passed import, playback, pause and rollback using a QA manifest. A provider-issued delivery manifest and owner acceptance remain outstanding.

1. Review the source, version, media and usage rights yourself. Grant one local approved manifest with `--write --cinematic /absolute/path/to/delivery.json` on the existing game client. Treat the approval evidence as an identifier. This workflow does not authenticate upstream signatures.
2. Read `maverick_ide.capabilities`. The cinematic summary identifies the approved artifact, revision, license, evidence reference and exact digest. No source folder is exposed.
3. Preview `maverick_ide.import_cinematic` using projectId, revision, manifest digest, artifactId, sourceRevision, an unused lowercase id and trigger. Review the cue and individual digests. Apply only the retained token with `maverick_ide.apply_bundle` and explicit approval, correlation ID and idempotency key.
4. In Creation plan review each media file and record provenance. Check playback, accessibility, stopping and input routing in the actual game. The IDE includes the delivery in web output. Game code owns when to start it, how to skip it, what saves contain and how to resume control.
5. Apply the returned inverse to withdraw the delivery. The service refuses to move a changed folder, including any new neighboring file. An unchanged delivery moves under `.maverick-ide/removed-cinematics` outside web output. Rebuild the game to refresh the export.

## Input fields

| Field | Value |
| --- | --- |
| schemaVersion, kind, ownerProduct | 1, cinematic, Cinemo |
| artifactId, sourceProject, revision | Stable artifact and project identifiers and immutable source revision |
| approval | Object with status approved and a nonempty evidence identifier |
| license, createdAt, engine | Usage terms, creation date and exact installed engine version |
| files.video | Required WebM or MP4 up to 64 MiB |
| files.captions | Optional WebVTT up to 256 KiB |
| files.audio | Optional WAV up to 16 MiB |

Each files entry has a local basename in file, a positive integer bytes and a lowercase sha256. Keep files beside the manifest. Use letters, numbers, underscores and hyphens followed by a lowercase extension. The importer checks headers, sizes and digests during preview and again at apply time. The MP4 header check follows the [WHATWG MP4 signature](https://mimesniff.spec.whatwg.org/#signature-for-mp4). The IDE preserves the original bytes. Confirm decoding on each target browser. External URLs, arbitrary paths and extra media roles are rejected.

The game receives `public/cinematics/<id>/cue.json` and the approved media. Resolve each relative name in cue.files from the cue URL. The public cue contains the trigger, resource and source identities, digest and filenames. The approval and license text stay outside that cue. Keep any attribution required by the license in the game's own credits.
