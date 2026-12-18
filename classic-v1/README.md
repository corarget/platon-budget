# Classic V1 · approved field cleanup

This is a recipe, not a prebuilt site or deploy workflow. The production clone still uses the original V1 layout, route aliases, data and API. Do not copy the deployment archive or runtime Worker into Git.

## Three semantic changes

- FreshHours: prefill the editable ending time in Minsk; no erasure when focused; remove the fill-in symbols. Keep the existing rules for unsupported/older intervals and manual override.
- MoneyPage: remove the amount placeholder and redundant "Последняя запись"; preserve actual notes, digits, BYN and card layout.
- TodayPage: remove the line that duplicates the visible "Добавить" button; keep real errors, source state and data.

Acquire the exact private artifact `Platon-Budget-Mobile-Week-v253-Release.zip` by SHA-256 `0264feca8797ffbf033a7d5a66279b236bbc1d304f10ddbdfd14977ae9ed666c`. Do not upload it as a website or source attachment.

```sh
PYTHONDONTWRITEBYTECODE=1 python3 classic-v1/derive.py /private/v253.zip /tmp/v1-approved-preview
python3 classic-v1/assemble.py /private/v253.zip /tmp/v1-approved-preview /tmp/v1-candidate
node classic-v1/verify-worker.mjs /tmp/v1-candidate /private/v253.zip
```

The Vite graph is cyclic: an entry imports route chunks and the lazy chunks import functions from that same entry. For this reason the assembler moves the active JS graph as a unit to unique filenames accepted by the exact prior SW. This is reference wiring, not a source rewrite. Reverse-renaming each graph file yields byte-identical originals except the three approved derivative hashes. The original styles and 257-entry asset manifest stay intact. The Worker changes one authenticated shell target string and otherwise is byte-identical. Fresh installations cache the new Classic V1 shell. Existing installs can use their saved V1 shell until an online visit; the existing registration then selects the new entry identifier and caches the equivalent updated shell. SW code is unchanged; neither snapshots nor existing data are cleared.

The public production gate and traffic switch are separate operator steps, never run in GitHub CI. Do not deploy the historical root build or pick the latest Worker by version number. Only the exact previously active v253 deployment approved for this cut can stage the new candidate; any legacy asset requested by the upload session or changed production configuration is a stop condition. Rollback is the exact previously active v253 version on the still-authorized same Worker, not a data restore.
