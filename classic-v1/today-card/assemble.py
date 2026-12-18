#!/usr/bin/env python3
"""Build a cache-safe Classic V1 overlay from exact v257 and an approved Today-card diff."""
from pathlib import Path
import argparse,base64,gzip,hashlib,json,re
H=lambda x:hashlib.sha256(x).hexdigest()
ENC=lambda x:base64.b64encode(x).decode()
J=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':'),sort_keys=True)
OLD={
 'baseDeployment':'69286b35-1daf-4a22-b40f-f5bb09aff004','baseVersion':'102492dc-f1b9-41d7-a65d-8ab16c9adabd',
 'baseWorkerSHA':'f9af41cde60295e45d6513ab36f063b0f191fed2f781378cf22ff4b6e44843aa',
 'baseManifestSHA':'8da67a0b8d3cfa68b5938145c90421f3d42cca805a0b2adbe152d62794b3b8d4',
 'preservedSW':'d51a2cf57060279c978a43399f05fb6fa622986f31b233625873c57d3496c09a',
 'basePacketSHA':'999850fee7e67bd5cb02f53a0fdaffdfc29ef6029d9e002e52de97e6a1b723a0'
}
BASE_BUILD='02ecf100a94fce92'
HOURS='FreshHours-'+BASE_BUILD+'.js'
CSS='index-DBMLZeKt.css'
BASE_EXACT={HOURS:'b78fdfa66dd8b72862defa9c4edeade8b4dc13b5257bf0f87daaa9782bf2aa8a',CSS:'c93299ab1cf8a666bef139f4e211da86f1bf7026a5c39c1c8144ad7e5e6ecca2'}
def need(ok,message):
 if not ok: raise ValueError(message)
def main():
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('base',type=Path);ap.add_argument('preview',type=Path);ap.add_argument('out',type=Path);ap.add_argument('--approved-ledger-sha',required=True)
 a=ap.parse_args();need(not a.out.exists(),'Use a new output directory')
 fr=json.loads((a.base/'freeze.json').read_text())
 wb=(a.base/'index.mjs').read_bytes();mb=(a.base/'manifest.json').read_bytes();sw=(a.base/'legacy-fallback/sw.js').read_bytes()
 for file,key in ((wb,'baseWorkerSHA'),(mb,'baseManifestSHA'),(sw,'preservedSW'),((a.base/'packet.gz').read_bytes(),'basePacketSHA')):
  need(H(file)==OLD[key],'Pinned '+key+' mismatch')
 m=json.loads(mb)
 need(len(m)==269 and fr['build']==BASE_BUILD and len(fr['assetList'])==12,'Unexpected baseline')
 for k,v in fr['assetList'].items():need(m.get(k)==v,k+' missing from exact base')
 exact={}
 for k,v in fr['assetList'].items():
  name=Path(k).name; data=(a.base/'stage-assets'/k[1:]).read_bytes()
  need(v['size']==len(data) and v['hash']==H(ENC(data).encode()+k.rsplit('.',1)[1].encode())[:32],name+' base bytes drift')
  exact[name]=data
 baseShell=Path(fr['shell']).name;oldShell=exact.pop(baseShell)
 need(len(exact)==11 and all(k.endswith('-'+BASE_BUILD+'.js') for k in exact),'Unexpected graph')
 exact[CSS]=(a.base/'unchanged-active/assets'/CSS).read_bytes()
 ledgerRaw=(a.preview/'changed-assets.json').read_bytes()
 need(re.fullmatch(r'[a-f0-9]{64}',a.approved_ledger_sha) and H(ledgerRaw)==a.approved_ledger_sha,'Unapproved ledger')
 ledger=json.loads(ledgerRaw)
 need(ledger.get('baseBuild')==BASE_BUILD and set(ledger.get('assets',{}))=={HOURS,CSS},'Approval scope drift')
 semantic=dict(exact)
 for k,rec in ledger['assets'].items():
  data=(a.preview/'public/preview/assets'/k).read_bytes()
  need(H(exact[k])==rec['from']==BASE_EXACT[k] and H(data)==rec['to'] and data!=exact[k],k+' unapproved bytes')
  semantic[k]=data
 need(semantic[CSS].startswith(exact[CSS]+b'\n') and b'data-today-week' in semantic[CSS][len(exact[CSS]):],'Not a scoped CSS append')
 build=H(J({**{k:H(v) for k,v in semantic.items()},'baseShell':H(oldShell),'transport':'classic-today-relative-v1'}).encode())[:16]
 names={k:(k.replace(BASE_BUILD,build) if k.endswith('.js') else 'index-'+build+'.css') for k in exact}
 reverse={v:k for k,v in names.items()}
 need(len(names)==len(reverse)==12,'Filename collision')
 def trans(b,mp):
  return re.sub(rb'(\./|/assets/)('+b'|'.join(re.escape(k.encode()) for k in sorted(mp))+rb')',lambda x:x[1]+mp[x[2].decode()].encode(),b)
 files={}
 for k,b in semantic.items():
  derived=trans(b,names)
  need(trans(derived,reverse)==b,'Non-reference drift for '+k)
  need(not any(b'./'+n.encode() in derived for n in names),'Old graph edge in '+k)
  files['/assets/'+names[k]]=derived
 shell='/assets/classic-shell-'+build+'.html';entry='/assets/index-'+build+'.js';css='/assets/index-'+build+'.css'
 shellBytes=trans(oldShell,names)
 need(trans(shellBytes,reverse)==oldShell and ('.'+entry).encode() in shellBytes and ('.'+css).encode() in shellBytes,'Broken shell graph')
 files[shell]=shellBytes
 need(not any(k in m for k in files),'Existing immutable path would be overwritten')
 added={k:{'hash':H((ENC(v)+k.rsplit('.',1)[1]).encode())[:32],'size':len(v)} for k,v in files.items()}
 manifest=J({**m,**added})
 seam='let e=s?a:new URL(`'+fr['shell']+'`,a),t=await i.ASSETS.fetch(new Request(e,{method:r.method}))'
 proposed=seam.replace(fr['shell'],shell)
 s=wb.decode();need(s.count(seam)==1 and proposed not in s,'Unexpected original Worker seam')
 candidate=s.replace(seam,proposed)
 need(candidate.replace(proposed,seam).encode()==wb,'Non-shell worker changed')
 freeze={**OLD,'candidateSHA':H(candidate.encode()),'manifestSHA':H(manifest.encode()),'routePrefix':'/assets/','rootSwitch':True,'preserved':len(m),'assetList':added,'shell':shell,'entry':entry,'css':css,'build':build,'graph':names,'semanticApproved':ledger,'approvedLedgerSHA':a.approved_ledger_sha}
 packet=gzip.compress(J({'release':freeze,'manifest':manifest,'pairs':[[seam,proposed]],'files':{k:ENC(v) for k,v in files.items()}}).encode(),mtime=0)
 a.out.mkdir(parents=True)
 for k,v in {'index.mjs':candidate.encode(),'manifest.json':manifest.encode(),'freeze.json':J(freeze).encode(),'packet.gz':packet,'packet.sha256':(H(packet)+'\n').encode()}.items():(a.out/k).write_bytes(v)
 prior={**{'stage-assets/'+k[1:]:v for k,v in files.items()},'legacy-fallback/index.html':oldShell,'legacy-fallback/sw.js':sw}
 for folder in ('unchanged-active/assets','stage-assets/assets'):
  for p in (a.base/folder).iterdir():prior['unchanged-active/assets/'+p.name]=p.read_bytes()
 for rel,data in prior.items():
  p=a.out/rel;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
 print(J({**{k:v for k,v in freeze.items() if k not in ('assetList','graph','semanticApproved')},'assets':len(files),'packetSHA':H(packet),'packetBytes':len(packet)}))
if __name__=='__main__':main()
