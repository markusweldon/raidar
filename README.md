<div align="center">

<img alt="Raidar" src="docs/brand/logo-dark.svg#gh-dark-mode-only" width="360"><img alt="Raidar" src="docs/brand/logo-light.svg#gh-light-mode-only" width="360">

**Would you catch an AI hacker? Replay a real attack and find out.**

Documented attacks, told from what investigators found. Each one is graded on how well the AI part is proven.

[![ci](https://github.com/markusweldon/raidar/actions/workflows/ci.yml/badge.svg)](https://github.com/markusweldon/raidar/actions/workflows/ci.yml)
[![refresh-data](https://github.com/markusweldon/raidar/actions/workflows/refresh.yml/badge.svg)](https://github.com/markusweldon/raidar/actions/workflows/refresh.yml)
[![code: MIT](https://img.shields.io/badge/code-MIT-c6f432?labelColor=111317)](LICENSE)

[**Open the live site**](https://raidar.dev)

</div>

[![A real break-in playing in 3D on Raidar: a clock, the attack log, and hundreds of servers with the attacker in the middle](docs/screenshot.png)](https://raidar.dev/watch/us-government-servers)

## What you can do on it

- **[Watch a real attack](https://raidar.dev/watch/us-government-servers).** It plays at full screen in 3D, and every block is a machine counted in the report. Press the button when you think you'd have noticed, and you get a picture of your result to share.
- **[Switch on your defences](https://raidar.dev/defences).** See which of the attacks yours would have kept out or limited, and which one to add next.
- **[Check your own software](https://raidar.dev/#affected).** Pick what you run to see which attacks involved it and what to do first. Follow one link for alerts, in a feed reader or Slack, with no account and no email address.
- **[See what the attacks have in common](https://raidar.dev/findings).** How attackers got in, how fast they moved and what stopped them. Every number opens to the attacks behind it.
- **[Look up the flaws they used](https://raidar.dev/flaws),** and whether [CVErdict](https://cverdict.dev) had flagged each one in time.

## How it stays honest

- **Claims and proof are kept apart.** Each attack shows what was claimed, what the evidence supports and what is still unknown, with a grade for how well the AI part is shown. [The rules are public](https://raidar.dev/findings#scoring).
- **Every attack links to its source,** and the site says whether advice comes from the report or from us.
- **New reports are marked as not reviewed.** Security publishers' feeds are checked every hour, but nothing joins the list of attacks until a person has read the source.

## Reviewed and not reviewed

| | Where it lives | Who decides |
| --- | --- | --- |
| Campaigns, products, replays | [`data/`](data) on `main` | A person, after reading the source |
| Just reported | `feed.json` on the `data` branch | A keyword match, and it is labelled that way |

Nothing moves from the second row to the first by itself. If a report is unsure about something, Raidar says so too.

## Ask it from your AI assistant

Add `https://raidar.dev/mcp` as a remote MCP server. It only reads, and there is no sign-in. In Claude Code:

```bash
claude mcp add --transport http raidar https://raidar.dev/mcp
```

| Tool | What it answers |
| --- | --- |
| `check_software` | Do these attacks involve what I run, and what do I do first? |
| `search_attacks` | Which attacks mention a country, industry, AI tool, product or CVE? |
| `get_attack` | What was claimed, what is proven, what is unknown and how it unfolded |
| `look_up_flaw` | Did an AI-driven attack use this CVE, and what did CVErdict say? |
| `latest_reports` | What is new this hour? These are marked as not reviewed |

## Open data

[Everything reviewed](https://raidar.dev/data) is free to download, with no key: [`raidar.json`](https://raidar.dev/data/v1/raidar.json) has it all, or take `attacks.json`, `software.json`, `flaws.json`, `replays.json` or `attacks.csv` from the same folder. Version 1 may gain fields, but none will be renamed or removed.

The list of new reports is plain JSON, updated hourly, with no key needed:

```
https://raw.githubusercontent.com/markusweldon/raidar/data/feed.json
```

Alerts for any software are an Atom feed. Put the names in the address:

```
https://raidar.dev/alerts?for=jenkins,fortinet
```

Report titles in both belong to their publishers. Treat them as untrusted text.

## Run it

You need Node 22.18 or newer.

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm test` | Runs the tests |
| `npm run validate` | Checks that every campaign has a source and every replay is in order |
| `npm run verdicts` | Copies CVErdict's record for each CVE in `data/flaws.json` into `data/verdicts.json` |
| `npm run scenes` | Saves the 3D scenes used in the findings' share images, `pipeline/scenes/`. Run it after the counts change. See the top of `pipeline/scenes.ts` |
| `npm run card` | Redraws the home page's share image, `site/public/og.png`. The build never does |
| `npm run collect` | Checks the feeds and writes `out/feed.json` |
| `npm run build` | Builds the site, with a page and a preview image for each entry, into `site/dist` |

## Add a campaign or fix a mistake

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Related projects

- [CVErdict](https://github.com/markusweldon/cverdict): which new software flaws are worth your time, and why
- [OpenFix](https://github.com/markusweldon/openfix): turns scanner findings into fixes, and proves each one works
- [PQCShift](https://github.com/markusweldon/pqcshift): finds the encryption a quantum computer could break
- [Agentinel](https://github.com/markusweldon/agentinel): checks what your AI agents can reach, and warns when they could leak data

## License

The code and the data are [MIT](LICENSE). The linked reports belong to their publishers.
