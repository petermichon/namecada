# TODO

Working notes for changes that are agreed but not made. Anything that grows past
a paragraph belongs in the issue tracker.

## Source picker

- **Sort the TLD rows by their bare name.** `orderSources` groups
  punctuation-led rows after letters and digits, so `.ai`, `.app` and `.com`
  land after `Z`. The dot should be ignored for the comparison only — `.ai`
  sorts as `ai`, `.app` as `app` — so the list reads as one A–Z sequence and the
  TLD rows sit among the letters instead of in a block at the end. The display
  keeps the dot. `groupOf` and `byName` in
  `apps/web/src/lib/source-search.ts` hold the current three-group rule, and
  `source-search.test.ts` pins it.

## GitHub rename

- **Update the owner references.** Replace the GHCR namespace in
  `.github/workflows/site.yml:34-35`, `apps/site/compose.yaml:8,15`,
  `apps/site/Dockerfile:4` and `docs/android.md:188`, and the public repo links
  in `apps/site/index.html:71,74,113-115`, `docs/distribution.md:51,115-118` and
  `package.json:6`. Leave `fixtures/` untouched — it is captured third-party
  data. Update the `origin` remote.
