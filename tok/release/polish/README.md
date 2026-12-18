# Platon polish · release on the existing V1 Worker

Never deploy a legacy build nor the latest version by number. Live release is v254 `0bd57009-23b0-49ba-ad86-087d4d9156bb`, deployment `542749ef-3143-443a-a39a-9a6e140b7801` 100%; v255 `ef5aadcc-c57e-4d24-9f6f-d5c0b06dd932` is stale and must not receive any traffic. Reconcile if either pin changes.

## Reproduce, review and stage

This tool directory later lives at tok/release/polish. Before packaging, recover the exact authenticated v254 artifacts privately: module index.mjs SHA256 `389500c1c0544a25ac0dc3044ff60cdaa3aae4d45be08e19c6b4e3adefaa184e`, 305-entry manifest SHA256 `3bb771b9df8ffa67c8f559ba2cd5f04dece7f91132fd498a6d8b903711a2e586`, packet.gz SHA256 `5c455a68be5ded2e5ee7473954e285ccf61a8111f52a552dcd235a19c54c3310`, freeze.json, legacy-fallback/index.html and /sw.js, plus stage-assets/. Keep this archive private; publishing the full worker source and its private deploy artifact is not needed.

```sh
python3 repack.py /private/v254-artifact /tmp/platon-git-plan/merged-tok/public /tmp/platon-v256  # repo plan below first
node check.mjs /tmp/platon-v256 /private/v254-artifact
python3 render-stage.py /tmp/platon-v256 > /tmp/platon-v256/stage-generated.js
node mock-stage.mjs /tmp/platon-v256 /private/v254-artifact /tmp/platon-v256/stage-generated.js
```

This changes exactly three strings in the verified v254 module: append all new paths to the same authenticated file allowlist, point the authorized shell to the new fingerprint, identify that shell through its header. Unmodify the three strings and the v254 module is byte-identical. All 305 old manifest paths remain; old open tabs may fetch old authenticated chunks. SW / Apple icon / manifest / owner session / D1 / Sheets / feed and provider links and both classic aliases retain their prior behavior. Root fails closed to the legacy authenticated shell if the new asset returns non-200. No preview token or production pairing exchange is required for local synthetic QA; do not enable preview URLs for the production Worker.

Stage-generated JS is intentionally stage-only deploy=false. Root first rechecks native production Builds auto_build_enabled=false, same v254 allocation, latest exact stale v255 pin, disabled Worker previews, existing compatibility/assets settings and five binding signatures. Stable stage should be v256 with its approved exact module and manifest; it leaves v254 live. The independent browser review runs only against a synthetic local copy. Do not cut over when any gate fails.

To publish or restore, inject __EXPECTED__ in switch.js with {action:'promote'|'rollback', version:'staged v256 UUID', candidateSHA:'the approved exact bytes', publishedDeployment:'exact post-switch allocation UUID (rollback only)'}. This is a separate operator action, rechecks both versions, no live write test. v255 can never be the rollback or promotion target. Use readback.js to verify the exact active module plus both feed tables and provider aggregate state. Keep v254 available and mark local QA logs as synthetic.

## GitHub main

Pin current main `615b21b2e84bc828227ff2fdfc222787b8b1d9c9`. Preserve the existing read-only workflow and all conditional disable guards; native Cloudflare auto-build must still be disabled. Never run old workflow dispatch, Wrangler deploy or cloudflare-deploy branch. Make a normal single-parent fast-forward commit on main. Suggested Git Data API: use remote main's actual tree as base, compare old blob hashes and create only changed tok/public, tok/test, tok/dev.mjs and new tok/release/polish files. No forced update or deletion, no secret/provider data. Do not copy packet/archives, experimental fixture data, unrelated files or node_modules to Git. Add a minimal manifest of approved packet/module hashes after freeze, verify remote HEAD/tree and Actions status separately. If remote main moves, do not overwrite or use a stale base tree.

```sh
python3 repo-plan.py /verified/main/tok /review /tmp/platon-git-plan
```

The plan does not write to GitHub. It materializes normalized candidate source blobs with expected local baseline digests and merged-tok/ exactly representing the remote source files after the proposed additive commit. Verify those baseline digests against the remote pinned main before updating anything. Rebuild from the new checked-in source and compare candidate module, manifest and packet SHA before using the stage.
