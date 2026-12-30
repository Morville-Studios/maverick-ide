# Windows x64 prototype for 0.19 X1

IDE only. Use Node 22.12.0 on Windows x64. From the IDE root run `npm ci --ignore-scripts --prefix tools/desktop-electron` and `npm audit --include=dev --prefix tools/desktop-electron`. Cache the [release archive](https://github.com/electron/electron/releases/tag/v45.8.3) electron-v45.8.3-win32-x64.zip under .artifacts/cf07-electron-cache/. The worker checks the exact installed versions and SHA-256 against the locked Electron package before unpacking. Never use an unknown archive or bypass the check.

Set package.json maverick.desktopRuntime to bundled with maverick.title and maverick.publisher strings. Keep a numeric version and a stable lowercase project ID. Run the normal checked build and invoke MCP package_game for windows with an approved fresh external output directory. The opted-in branch rejects an unavailable runtime, Linux and Steam. Projects without the flag retain their existing delivery path. Verify delivery.json runtime.name equals electron before opening the executable. Share only within approved local QA. Keep the whole directory with all libraries and notices.

The sandboxed renderer loads inventory files over a private game scheme. No listening port, external navigation or Node bridge. Preferences use %APPDATA%/MaverickGames/<projectId>. For updates, test a separate output with the same ID after quitting. Keep the previous folder for rollback. Check save compatibility before switching versions.

Run the consumer's interactive Windows test separately. The generic nativeProbe result does not qualify this runtime. Before distribution, review licenses and asset rights, update policy, Electron fuses, code signing, installer and rollback testing. The prototype is unsigned.
