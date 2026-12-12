# Cloudflare publication

Set Pages Build command to python3 build_pages.py, output directory dist. Keep production branch main, framework None. The script stages public files only. It optionally overlays AXI_Rewritten_Project_Guides_EL_EN.zip from the root of the repository, validates the guide paths and updates the reader index and cache version. The ZIP is not copied into dist. Do not upload secrets or other private files. Functions stay in the repository root and _routes.json is copied into dist.

D1: after the two tables have been created, execute migrations/seed-all.sql as one statement in the D1 dashboard console. It inserts all 36 language records without overwriting existing rows. Check SELECT lang, COUNT(*) AS projects FROM published_projects GROUP BY lang; expected 18 en and 18 el. No public admin mutation routes are enabled. Authentication must be configured and verified before enabling writes.
