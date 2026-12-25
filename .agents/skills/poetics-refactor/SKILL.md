---
name: poetics-refactor
description: Use before renaming, moving, splitting or merging any function, hook or component in a Poetics repo, so the unit keeps its identity and history.
---

# Refactor without losing identity

`poetics` is the Poetics CLI; run it through your package manager
(`npx --no-install poetics`, or `pnpm poetics` in the Poetics repository). A unit's `uid`
never changes: a rename or move keeps the same unit file, and its lineage
records what happened. Without an MCP server, `reference.md` in this skill's
folder says how to declare lineage by hand.

1. **Before touching code**, find every unit you will rename, move, split or
   merge (`poetics_search` or `poetics_context_pack`) and note each uid.
   `poetics_impact` with those `units` lists the callers to update.
2. **Make the code change**, then run `poetics index` (a dry run). You do
   not need to declare anything first. It follows renames and moves itself,
   including a move and a rename at once, and with edits, by content or by
   syntax-tree similarity, whether you moved files with git or deleted and
   rewrote them. It lists each as a `>` line, and the tests it relinks as `=`
   lines; the command it prints at the end records them with lineage, and
   versions for the code that changed (`poetics-change`).
3. **Declare lineage** with `poetics_declare_lineage` (`kind`, `from` uids,
   `to` as `file#name`) only for each `?` line (look-alikes it would not
   guess), and every split and merge, which are never inferred. It is checked
   against the code: if it is rejected, fix the code or the declaration. Then
   run `poetics index` again.
4. **Check:** run the tests, then `poetics verify` once; run it again only
   after fixing an error.

Never work around a problem by deleting unit files or rewriting `versions`.
If a declaration does not fit these cases, stop and ask.
