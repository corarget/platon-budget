#!/usr/bin/env python3
from pathlib import Path
import base64, json, hashlib, sys
p=Path(sys.argv[1]); f=json.loads((p/'freeze.json').read_text()); raw=(p/'packet.gz').read_bytes()
sha=hashlib.sha256(raw).hexdigest()
assert sha==(p/'packet.sha256').read_text().strip()
pin={k:f[k] for k in ('candidateSHA','manifestSHA','rootSwitch','routePrefix','baseWorkerSHA','baseManifestSHA')};pin['packetSHA']=sha
template=Path(__file__).with_name('stage.js').read_text()
assert template.count('__EXPECTED__')==template.count('__PACKET__')==1
print(template.replace('__EXPECTED__',json.dumps(pin,separators=(',',':'))).replace('__PACKET__',base64.b64encode(raw).decode('ascii')))
