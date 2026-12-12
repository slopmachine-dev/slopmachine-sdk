---
"@slopmachine/core": minor
---

Generated URLs no longer depend on the order you write object keys in. `variables`, `metadata`, and per-step `aspectRatio` / `duration` / `attachments` maps are now serialized with their keys sorted at every depth (integer-like keys first, as JavaScript orders them), and `undefined` fields are dropped. The Swift SDK builds the same URLs.

Existing URLs whose `variables` or `metadata` keys weren't already in this order change once, so those images, videos, text and audio are downloaded again from the CDN after upgrading. Request bodies sent by `executePipeline` are unchanged.
