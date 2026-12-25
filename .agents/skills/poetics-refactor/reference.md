# poetics-refactor: declaring lineage by hand

Without the MCP server, declare what `poetics index` queues (`?` lines), and
every split and merge, in the unit files themselves:

- **Rename or move:** keep the same file and uid. Update `name` and/or
  `location.file`, and append to `lineage`:
  `{ "kind": "move", "from": "src/old/path.ts" }` or
  `{ "kind": "rename", "from": "oldName" }`.
- **Split:** the original uid continues as the part that keeps the old name.
  Mint uids for the new parts (`poetics uid 2`); each new unit's `lineage`
  gets `{ "kind": "split", "uids": ["<original uid>"] }` and the original
  gets `{ "kind": "split", "uids": ["<new uids>"] }`.
- **Merge:** the surviving unit gets
  `{ "kind": "merge", "uids": [<merged uids>] }`. Do not delete the merged
  units' files; append a final `removed` version (see `poetics-change`) with
  rationale "Merged into <uid>: <why>" so their history stays readable.

Then append a version to each unit whose source text changed, per
`poetics-change`. A pure move with identical text needs no new version.

`poetics verify` fails a unit whose name or location changed without a new
lineage entry, a unit left behind in a deleted file, and a deleted unit file.
