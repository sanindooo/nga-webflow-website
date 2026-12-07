# CMS Display Names

Client-facing text (CMS item names, filter categories, labels) must not show internal sorting keys.

- Strip leading `NN-` / `YYYY-` prefixes from source folder names. The year belongs in the `year` field. `2021-Golden Tower` becomes `Golden Tower`.
- Title-case the result (docx often uses lowercase): `Urban Design`, not `01-Urban Design` or `Urban-Design`.
- Hyphens are fine in slugs (`golden-tower`) and where they are part of a proper name (`High-Rise`, `CMA-CGM`, `78-89 Lots Road`). Do not insert hyphens between words otherwise.
