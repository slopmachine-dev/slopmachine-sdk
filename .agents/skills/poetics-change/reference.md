# poetics-change: by hand, and open items

Read this when there is no MCP server, when `poetics index` cannot record a
change, or when you record an assumption, consideration or planned work.

## Without the MCP server

- **Link a test** that `poetics index` does not: add
  `{ "file": "<path>", "via": "explicit" }` (and `"name"` when one test
  covers it) to the unit's `tests`.
- **Callers of an interface change:** `poetics impact` lists the components
  whose closure changed; `grep -l '"<uid>"' .poetics/units/*.json` finds the
  units that depend on it. Give each caller you update its own version.
- **A version's own rationale:** edit the `rationale` (and `links`) of the
  version `poetics index` appended. Only a version not yet committed may be
  changed.
- **Docs:** edit the doc comment (TSDoc, or `<!-- @component -->` in a Svelte
  file); the next `poetics index` copies it into the unit's `docs`.
- **Notes:** write the note file as `poetics-gotcha` describes.

## Without `poetics index`

1. **Hashes:** `poetics hash <file>#<name>` prints the `b3:` `contentHash`
   (the normalised syntax tree, so formatting and comments never change it)
   and the `interfaceHash`. `poetics verify` prints the same `contentHash` for
   any unit that is behind. Provisional `git:` hashes are history only.
   Formatting and comment-only edits are not a new version.
2. **Append a version** to `.poetics/units/<uid>.json`. Never edit or remove
   earlier entries.

   ```json
   {
     "contentHash": "b3:<contentHash>",
     "interfaceHash": "b3:<interfaceHash>",
     "parent": "<previous version's contentHash>",
     "change": "behaviour",
     "actor": { "kind": "agent", "tool": "<your agent tool>", "model": "<your model id>", "reviewed": false },
     "rationale": "<one or two sentences: what changed for this unit and why>",
     "links": [{ "kind": "github-issue", "ref": "#123" }]
   }
   ```

   Rationale describes this unit's change, not the whole commit.
3. **A new unit** (a new exported function, hook, component or type): mint a
   uid with `poetics uid`, create `.poetics/units/<uid>.json` with a single
   `"change": "created"` version and `"parent": null`, and link its tests.
4. **A removed export:** keep the unit file and append a version with
   `"change": "removed"`.

## Open items

Open items are notes, anchored to the narrowest unit, path,
dependency or command; one about nothing in the code belongs in an issue.
Record one with `poetics_record_note` and a `statement` when:

- the code now relies on something nobody has checked: an `assumption`, with
  its `consequence` (what breaks if it is false) and, when you can, a `check`
  that would confirm or refute it;
- something should be weighed later (a size limit, the next major version of
  a dependency): a `consideration`, with its `trigger`, or a `dependencies`
  anchor with a range when the trigger is a version;
- you leave work undone on this code: a `planned` note linking its issue. The
  issue keeps the status; don't copy its description.

A `TODO`, `FIXME` or `HACK` comment you add references what tracks it:
`TODO(#123)` or `TODO(note:<id>)`. When an assumption is checked, resolve its
note with `outcome` `confirmed` or `refuted` and `resolvedBy` the change;
never delete it.
