---
name: poetics-change
description: Use when editing a function, hook, component or type in a Poetics repo, to classify the change, update tests and docs, and record per-unit rationale in .poetics/units.
---

# Change a unit and record why

`poetics` is the Poetics CLI; run it through your package manager
(`npx --no-install poetics`, or `pnpm poetics` in the Poetics repository). If you have not
read the unit's `poetics_context_pack` yet, start there. Without an MCP server,
`reference.md` in this skill's folder says how to do each step by hand.

1. **Change the code and its tests.** Every change ships with tests. A test
   beside the unit that names it (`a.ts` and `a.test.ts`, `A.svelte` and
   `A.test.ts`), or elsewhere in its package that uses it, is linked by
   `poetics index`; link any other with `poetics_link_test`.
2. **For an interface change**, `poetics_impact` with the changed `units`
   lists the callers to update.
3. **Record it.** `poetics index` is a dry run: it lists what it would record
   and ends with the command that records it, which is
   `poetics index --write --rationale "<why>" --agent <your agent tool> --model <id>`.
   It classifies each change, appends versions, creates units for new
   exports and links tests.
4. **Give each version its own reason** when one rationale does not fit
   every unit: `poetics_record_rationale` with the unit, what changed for it
   and why, and `links` to the issue, task, decision or plan section it came
   from. Only a version not yet committed can be changed. Check each version's
   `change`:
   - `interface`: the public signature changed (parameters, return type,
     props, events, snippets, default prop values);
   - `behaviour`: the body can give different results (a refactor that cannot
     is still classed `behaviour`; say so in the rationale);
   - `cosmetic`: types or docs only;
   - `removed`: the export was deleted; its unit file stays.
5. **Update the docs** if behaviour or interface changed: `poetics_set_docs`
   with the unit and the new docs writes the doc comment in source and the
   unit's `docs` together. `poetics index --write` also copies an edited doc
   comment into `docs`. Verify warns `stale-docs` only after an `interface`
   change whose docs were not set again for the new version: set them, even
   to the same words, or leave the warning if they still hold.
6. **Notes.** If verify says a note on a unit you changed needs re-checking,
   confirm it still holds (`poetics_record_note` with `confirm` and its id) or
   retire it (`poetics-gotcha`). Record a pitfall that cost you time with
   `poetics-gotcha`. An assumption the code now relies on, something to weigh
   later, or work you leave undone is a note too; see `reference.md`.
7. **Check:** run the tests, then `poetics verify` once, when the change is
   recorded; it checks what CI checks. Errors must be fixed; each warning says
   what would clear it, and some may be left as they are. Run it again only
   after fixing an error.
