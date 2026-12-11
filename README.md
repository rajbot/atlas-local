# Atlas (local only)

**See a codebase as boxes you open in place, and see what changed, without anything leaving your machine.**

This is a fork of [Atlas](https://github.com/papapitufo/atlas) 0.4.0 by Robi Moller. Upstream publishes the map as
a Claude artifact, loads its layout engine and fonts from CDNs, and can send code under a box to a model from
inside the page. This fork does none of that.

## What is different from upstream

| | Upstream Atlas | atlas-local |
|---|---|---|
| Where the page goes | Published as a private Claude artifact | `.atlas/atlas.html` on disk, never published |
| Layout engine (ELK) | Loaded from jsDelivr | Written into the page |
| Fonts | Google Fonts | System fonts |
| Diffs | `diffs.json`, fetched (not from `file://`) | Inside the page, work from `file://` |
| Code for "Ask Claude" | `source.json`, readable by anyone with the page | Not written |
| Asking from the page | Calls a model through the artifact | "Copy for Claude Code" prompt only |
| Network policy | None | Content-Security-Policy: `default-src 'none'`, `connect-src 'none'` |

Everything else is upstream's: drill-down boxes, arrows and gateways, database tables, the commit timeline, the
Claude-turn row, themes, and "Open in VS Code".

Claude Code still reads your repo to write the model, exactly as it does for any other task. What this fork
removes is every *extra* place the code or the map could go.

## Install

```
/plugin marketplace add rajbot/atlas-local
/plugin install atlas-local@atlas-local
```

Or from a clone: `git clone https://github.com/rajbot/atlas-local`, then `/plugin marketplace add /path/to/atlas-local`.

Then run `/reload-plugins`, or start a new session.

Hooks load at session start, so the Claude-turn row needs a new session. Run `/atlas` in a repo (it may be listed as `/atlas-local:atlas`) and open the file it names:

```
open .atlas/atlas.html
```

Don't install this next to upstream Atlas, or `/atlas` shows up twice and both hooks run.

Needs Node 20 or newer and git. No `npm install`: there are no dependencies to fetch.

## What is stored, and where

- `<repo>/.atlas/model.json`: the meaning (boxes, names, summaries, globs), written by Claude.
- `<repo>/.atlas/atlas.html`: the page. It holds file paths, summaries, commit subjects, your prompts for
  recorded Claude turns, and diffs (secret-looking values masked). Build with `--no-diffs` to leave diffs out.
- `<repo>/.atlas/index.json`: file to box.
- `.git/atlas/` and `refs/atlas/turns/`: snapshots of Claude turns. Never pushed.

Add `.atlas/atlas.html` to `.gitignore` if you don't want the page committed.

```
node skills/atlas/build.mjs <repo>/.atlas/model.json --summary    # also: --commits N, --since DATE, --no-history, --no-diffs
```

## Check it yourself

```
npm test                                                   # includes test/local-only.test.mjs
grep -nE "https?://|fetch\(|<link|src=" skills/atlas/viewer.html    # prints nothing
```

Then open a built page with the browser's network panel open: it should list the page itself and nothing else.

## License

MIT, as upstream. ELK is EPL-2.0. See [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md).
