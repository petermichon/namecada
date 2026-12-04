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
