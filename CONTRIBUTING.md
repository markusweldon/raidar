# Contributing

## What counts as evidence

- Link the original report, from whoever did the investigation or runs the affected product. News coverage is not enough.
- Every number, time and file name must be in that report.
- Write it in your own words. Don't paste text from the report.
- If the source says "likely" or "almost certainly", keep that. Use the `unknown` field for what nobody knows yet.
- Don't name victims the source didn't name, and don't link to stolen data or working attack code.

## Adding a campaign

1. Add it to [`data/campaigns.json`](data/campaigns.json).
2. If it involves software people can check for, add that to [`data/products.json`](data/products.json) with the first thing to do. List any other names headlines use for it under `names`, so alerts can match them.
3. If the report names a CVE, add it to [`data/flaws.json`](data/flaws.json) and run `npm run verdicts`. That copies what CVErdict says into `data/verdicts.json`, so don't edit that file by hand.
4. Run `npm run validate` and `npm test`.

Its page, preview image, sitemap entry and feed entry are made for you. `slug` is its web address, so don't change it later. `added` is the date it goes on Raidar.

A replay needs a report with real timestamps. If the report leaves gaps, the replay's `note` has to say what was filled in and how.

If the report says when the defenders noticed, add `real` (`who` and `at`) to `relive`. The ending then compares the visitor with them.

Import a new replay in [`site/src/main.js`](site/src/main.js) and [`api/_records.js`](api/_records.js).

Every replay needs a `brief`: who was hit (`hit`), the `way` in, the `ai` used and the `outcome`. Name the software and the CVE if the report does.

## Adding a publisher

Add its feed to [`data/sources.json`](data/sources.json). `hosts` lists the only sites its links may point to. Then run `npm run collect` and read what it picks up.
