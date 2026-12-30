# Replay GIF command

The Raspberry Pi makes the "Everyone" GIF of a finished contest with the renderer behind the page's **Save GIF** button (`src/lib/replayGif`). The command is `scripts/replay-gif/command.ts`, packaged so the Pi builds nothing.

## Contract

```sh
node <install dir>/replay-gif.mjs <replay.json> <out.gif>
```

The input is a replay file as published. Times are in America/New_York. It uses no network.

| Exit      | Meaning                                                                                                   |
| --------- | --------------------------------------------------------------------------------------------------------- |
| 0         | The whole GIF is at `<out.gif>`, which appears only once finished.                                        |
| 3         | A valid replay that makes no useful GIF: not final, or VIPs scored against a cash line at under 10 steps. |
| 2         | Wrong arguments.                                                                                          |
| any other | Failed: unreadable, invalid or over 20 MB, unwritable output, stopped, or a broken install.               |

Any exit but 0 leaves no file at `<out.gif>` (one from an earlier run is removed, except on wrong arguments) and one line on stderr. SIGINT and SIGTERM exit 1 the same way. A process killed outright (SIGKILL) can leave a `<out.gif>.<pid>.partial` beside it, which the next run for that output removes, so don't run two at once for one output.

## Package

`npm run replay-gif:package` writes `replay-gif-dist/replay-gif-linux-arm64.tar.gz` (about 14 MB, 30 MB unpacked) and its `.sha256`. The same commit packed with the same Node version gives the same bytes, on macOS or Linux; another Node version compresses differently. It holds:

- `replay-gif.mjs`, the bundle
- `fonts/` (Geist's Latin, Cyrillic and Vietnamese subsets) and `licenses/`, with those of Skia and the libraries compiled into the canvas binary
- `node_modules/@napi-rs/canvas` and its linux-arm64 (glibc) binary, at the versions and checksums in `package-lock.json`
- `VERSION`, the source commit, and `NODE_VERSION`, the Node it is built and tested with (from `scripts/replay-gif/.nvmrc`). Node itself is not included.

CI builds it on linux-arm64 for every PR and makes a GIF from a fixture with it (`scripts/replay-gif/smoke.sh`).

## Publishing

Run the **Replay GIF Release** workflow on `main`. It tests and packages with a read-only token, then publishes a GitHub release tagged `replay-gif-<first 12 characters of the commit>` with the two files. It fails if that tag exists. This repo is public, so the package holds no contest data.

## Installing and updating

The installer (dfs_ops) pins a release tag and the archive's SHA-256, both recorded in its own repo, so a replaced release asset fails the check:

1. Install the Node version in `NODE_VERSION` from the official linux-arm64 archive, checked against its `SHASUMS256.txt`.
2. Download `replay-gif-linux-arm64.tar.gz` from the pinned release and check it with `sha256sum -c` against the pinned value.
3. Unpack it into a new directory named after the tag, then point a `current` symlink at it. Going back is pointing the symlink at the old directory.

`<install dir>/VERSION` says which commit is installed.
