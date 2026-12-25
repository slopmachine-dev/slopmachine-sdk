# poetics-orient: details and the fallback

## More from the server

- `poetics_context_pack` refuses an ambiguous name with its candidates; pick
  one and call again. Its `tokenBudget` defaults to 4000; ask for a larger
  one, or use `poetics_unit` or the file itself, when it is cut.
- `poetics_unit` with `history: n` gives the newest `n` versions, newest
  first, with change class, rationale, links and commit. Follow `plan` and
  `decision` links into the documents they name.
- `poetics_unit` says whether recorded test runs cover the code as it is now:
  `verification` for the unit (`verified`, `failing`, `stale` or `none`) and
  `verified` for each linked test. `none` means no run was recorded, not that
  the tests fail. A recorded pass is a claim by whoever ran it. A context pack
  gives the same when a run covers the unit, and leaves both out when none does.
- `poetics_changes` with `impact: true` adds the units each change reaches.

## Reading flags

- `provisional: true` marks a `git:` hash recorded before the indexer; a
  `rehash` version after it re-records the same code under a `b3:` hash, so it
  is bookkeeping, not a change.
- A `rehash` with the same `contentHash` as the version before it re-records
  an interface hash the adapters' rules now compute differently;
  also bookkeeping.
- `reviewed: false` on an agent actor means a human has not approved that
  rationale yet; weigh it accordingly.

## Without the server

- Find the unit with `grep -l '"name": "<name>"' .poetics/units/*.json` and
  read its `versions` oldest to newest, or run `poetics log <unit>` and
  `poetics why <unit>`.
- Find dependents with `grep -l '"<uid>"' .poetics/units/*.json`.
- Find notes with `grep -ril '<uid, path or error>' .poetics/notes/`.
- Run `poetics changes [from] [to]` for a range.
