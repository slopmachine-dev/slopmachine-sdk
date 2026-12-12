---
"@slopmachine/core": patch
---

`colors`, `fonts` and `brandKit` are now written into image URLs with their keys in sorted order and undefined fields dropped, so the order you write the keys in no longer changes the URL, and web and Swift build the same URL for the same directives. URLs that use these options change once.
