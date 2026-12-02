---
name: volleymaps-sync
description: Refresh City of Toronto drop-in volleyball sessions in the VolleyMaps database. Use when asked to sync, refresh or update city sessions, or when sessions look stale. Dry run, apply, then verify counts.
---

# volleymaps-sync

Re-run every few weeks. The city feed only shows about 6 weeks, so old sessions go stale if skipped.

1. **DATABASE_URL.** Load it from `.env.local` in this repo. Never print it. This hits the real Neon database.
2. **Dry run.** `node scripts/sync-toronto-dropin.mjs --dry-run`. Read the full output.
   - `No geocode for location IDs`: add them to `scripts/data/toronto-rec-geocodes.json`, then re-run.
   - `Validation failed`: stop and show the lines.
   - Compare venue and session counts with the last run. A big drop means the city feed changed: ask Nimo before applying.
3. **Apply.** Ask Nimo first. Then `node scripts/sync-toronto-dropin.mjs`. It rebuilds only `city-` venues and leaves hand-curated venues alone.
4. **Verify.** Run it again with `--dry-run` and check the counts match. Then count `game_sessions` for `city-` venues with `mcp__Neon__run_sql` (project `dayfold`, database `volleymaps`) or a small query through `scripts/lib/seed-client.mjs`. Report the counts.
5. **Stale list.** Note city venues that now have zero sessions. Update the Open list in CLAUDE.md only if it changed.

No commit is needed: the sync writes to the database, not the repo.
