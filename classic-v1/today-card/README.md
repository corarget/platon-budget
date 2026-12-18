# Classic V1 · Today hours

This is a recipe for a release artifact, not a workflow or a copy of the prebuilt Worker. It adds today's Minsk work-hours total inside the existing weekly tile. The total is independent of a browsed calendar date. A confirmed zero differs from unavailable data; no timer, design change, provider write, or data migration. The existing week, form, journal and controls remain.

## Reproduce

Recover the exact previous v257 release bundle (private) with module SHA256 `f9af41cde60295e45d6513ab36f063b0f191fed2f781378cf22ff4b6e44843aa` and packet SHA256 `999850fee7e67bd5cb02f53a0fdaffdfc29ef6029d9e002e52de97e6a1b723a0`. Keep that bundle and generated modules out of Git.

```sh
PYTHONDONTWRITEBYTECODE=1 python3 classic-v1/today-card/derive.py /private/v257 /tmp/v1-today-preview
python3 classic-v1/today-card/assemble.py /private/v257 /tmp/v1-today-preview /tmp/v1-today-artifact --approved-ledger-sha ac6a03fb954a7a918b3f15f41c5d0bf7efb2c568f50d0d209f568ca8fa11c442
node classic-v1/today-card/verify-worker.mjs /tmp/v1-today-artifact /private/v257
```

Exactly FreshHours and scoped CSS change semantically. Reversible reference wiring puts the cyclic active module graph, stylesheet and shell in a safe fresh filename namespace. Original CSS and old JS are not overwritten. The 269 original manifest entries and SW bytes stay exact. The Worker changes only its existing authenticated canonical shell pointer; API, D1, hours provider, auth, classic routes and existing snapshots are untouched. Existing offline caches may continue to show the prior screen offline; online navigation and fresh installations get the new shell.

Production stage (never CI) must verify native Builds off, the existing owner-auth configuration and active/latest exact v257. If an asset session asks for any old digest, stop instead of guessing. After a successful stage, explicitly verify v258's module and immutable asset manifest before switching the sole allocation. Rollback uses exact v257 (not v256/TOK and not a GitHub legacy build); never roll back records or change provider permissions for a UI change.
