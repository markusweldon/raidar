<div align="center">

<img alt="Raidar" src="docs/brand/logo-dark.svg#gh-dark-mode-only" width="360"><img alt="Raidar" src="docs/brand/logo-light.svg#gh-light-mode-only" width="360">

**Would you catch an AI hacker? Replay a real attack and find out.**

Documented attacks, told from what investigators found. Each one is graded on how well the AI part is proven.

[![ci](https://github.com/markusweldon/raidar/actions/workflows/ci.yml/badge.svg)](https://github.com/markusweldon/raidar/actions/workflows/ci.yml)
[![refresh-data](https://github.com/markusweldon/raidar/actions/workflows/refresh.yml/badge.svg)](https://github.com/markusweldon/raidar/actions/workflows/refresh.yml)
[![code: MIT](https://img.shields.io/badge/code-MIT-c6f432?labelColor=111317)](LICENSE)

[**Open the live site**](https://raidar.dev)

</div>

![The Raidar home page, with a real break-in playing in 3D](docs/screenshot.png)

## What it does

- **Puts you inside an attack.** [Watch one](https://raidar.dev/watch/us-government-servers): it plays a real break-in at full screen, in 3D. Every block is a machine counted in the report, and one may be yours. The attacker is one black server. Its attacks run along the floor to each machine: failures fade and break-ins stay lit. A log types out who gave each order and what the AI did with it, in our words, from the report. Press the button when you think you'd have noticed.
- **Separates claims from proof.** Each attack shows what was claimed and what the evidence supports, with a grade for how well the AI part is shown. [The rules are public](https://raidar.dev/findings#scoring), and weak cases are marked as weak.
- **Shows what the attacks have in common.** [The findings page](https://raidar.dev/findings) counts how attackers got in, how fast they moved and what stopped them. Every number opens to the attacks behind it, and each finding has its own page and a picture to share.
- **Says what would have stopped them.** Every attack lists the defences that would have kept the attackers out or limited the damage, and whether that comes from the report or from us. [The defences page](https://raidar.dev/defences) ranks them.
- **Replays an attack.** Play, pause or step through a real break-in, next to the files and log entries it left behind. Every step says what would have stopped it.
- **Answers "am I affected?"** Pick the software you use to see which campaigns involve it and what to do first.
- **Sends alerts.** Pick your software and follow one link, in a feed reader or Slack. It covers reviewed attacks, plus new reports that name your software, marked as not reviewed. No account, and no email address to give.
- **Checks each flaw against CVErdict.** [The flaws page](https://raidar.dev/flaws) shows which CVEs the attackers used and whether CVErdict flagged them in time. Live catches and later tests are kept apart.
- **Lists the campaigns.** Each one links to the original report and says what is still unknown.
- **Watches for new reports.** Every hour it checks the feeds of security publishers for reports about AI-run attacks.
- **Gives everything its own page.** Each attack, replay and piece of software has a link you can share. There is an [RSS feed](https://raidar.dev/feed.xml) of new attacks and replays.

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

- [CVErdict](https://cverdict.dev): which vulnerabilities matter today, and why
- [OpenFix](https://openfix.dev)
- [PQCShift](https://pqcshift.dev)
- [Agentinel](https://markusweldon.github.io/agentinel/)

## License

The code and the data are [MIT](LICENSE). The linked reports belong to their publishers.
