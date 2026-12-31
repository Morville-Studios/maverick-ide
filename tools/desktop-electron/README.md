# Bundled desktop delivery · 0.19.0 development

Use a trusted checkout, Node 22.12+ and the matching native host. From the IDE root run `npm ci --ignore-scripts --prefix tools/desktop-electron` and `npm audit --include=dev --prefix tools/desktop-electron`. Download the official [Electron 45.8.3 archive](https://github.com/electron/electron/releases/tag/v45.8.3) for that host into `.artifacts/cf07-electron-cache/` using its original filename. The packager checks locked versions and the SHA-256 provided by the installed Electron package. Neither the IDE nor games require these optional tools for ordinary web development.

1. Set a numeric game version and a stable, lowercase project ID. Use the publisher field in the hub or MCP for a game without a publisher. To persist it, set package.json via `maverick.publisher` or a string author. The optional `maverick.title` sets the window title. Set `maverick.desktopRuntime` to `bundled` to prevent switching this project to a browser launcher.
2. In Projects, close the game, inspect the trusted folder, review its files and open **Export a checked game build**. Select a target and a separate existing folder. Confirm the local build. MCP uses the same service via `package_game` with project, revision, write, execute, output and explicit approval grants.
3. Review delivery.json, included notices, asset rights, executable path and runtime version. Verify the entire package against trusted checksums before opening. Checksums alongside a package detect corruption but cannot authenticate a download.

| Target | Host | Local installation |
| --- | --- | --- |
| windows-bundled | Windows x64 | Run the reviewed `.\install.ps1 -Destination D:\Games` from the exported folder with an existing destination. It checks the copied inventory before renaming a fresh folder. Launch the printed executable. No elevation, registry changes or execution policy override needed by the installer. If scripts are disallowed use the intact content folder. |
| linux-bundled | Linux x64 | Keep the content directory together and launch the executable named in the receipt. Requires desktop libraries and an OS supporting Chromium sandboxing. |
| linux-deb | Debian-compatible x64 with dpkg-deb | Experimental unsigned local package for a disposable host. Check package identity, declared dependencies and contents before any installation. The system package manager owns removal and updates. |
| macos-bundled | macOS arm64 or x64 | Experimental local .app for the host architecture. Keep accompanying notices. Signing and notarization for distribution are pending. |

Web ZIP and mobile web remain separate. The original windows and linux choices use the game’s installed delivery CLI unless the project requires bundling. Steam previews remain separate. No silent browser fallback. A missing runtime or host mismatch fails the build.

## Updates and rollback

Quit first. Back up the profile at the storage path in the receipt and retain the last working package. Install each folder build separately. Use a different empty destination when repackaging identical web content with a different runtime or version. The folder key includes the web inventory digest. Keep the original project ID to preserve the game origin. Never run two games sharing that ID against the same profile. Verify the save before retiring the old folder. For rollback restore the profile backup and reopen the previous build. To uninstall a folder installation remove only that version's folder after quitting. Profiles remain separate. Debian installations require the package manager and a retained prior package for rollback.

The renderer has no Node bridge. It uses an inventory-backed local scheme, verifies content digests and blocks external navigation and downloads. Review Electron security updates, fuse configuration, code signing, installer behavior, licenses and distribution rights before shipping. A verified package only establishes the inventory. Native launch and human acceptance are separate gates.

## Local QA

Run `npm run qa:relaunch` on Windows for the disposable bundled WebGL2 storage test. With an authorized private Cat Fighters copy use `npm run qa:desktop -- "<game folder>"`. Both commands use isolated fixtures. The latter invokes the game’s own trusted test and build scripts. Never add a private path to CI.
