#!/usr/bin/env python3
"""Offline assembly of approved Classic V1 derivative scripts; never calls production."""
from pathlib import Path
import argparse, base64, gzip, hashlib, json, re
from zipfile import ZipFile
H=lambda x:hashlib.sha256(x).hexdigest()
ENC=lambda x:base64.b64encode(x).decode()
J=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':'),sort_keys=True)
OLD={
 'baseDeployment':'17a2fb7c-1613-4103-a033-f6d303e54376','baseVersion':'947e2004-1fe1-44eb-9497-41a25328cbb8',
 'baseWorkerSHA':'667a1cdc7d16a95acadaa1d20dc4f7a709bae51d15066de0567b3dd1aaa0a5df',
 'baseManifestSHA':'4a919d3d13ad05b1ab55a5e9e9dfc830cc7aff08e2d563e93aceae01932c2169',
 'preservedSW':'d51a2cf57060279c978a43399f05fb6fa622986f31b233625873c57d3496c09a',
 'baseArchiveSHA':'0264feca8797ffbf033a7d5a66279b236bbc1d304f10ddbdfd14977ae9ed666c',
 'latestStale':'c2fb8006-d459-4e53-bfc6-cfb8214fa15b',
}
APPROVED={
 'FreshHours--bDdw4uJ.js':('4f4588189caf11d1cca32b4fbd980184d1541122aeaa8c92226eeeba15de18e6','dead6553b55c923050717d6f9e28b77d5f8724596462321ecc597ce22f59b0b2',7),
 'MoneyPage-BqHK4g4i.js':('a1d0c3bad35d4c252624894d6839470522bfbe44172f7a8b9ef4af8a39adfba6','ba1ccaa04a1791887dedcb73118caa87d59d3297d17124c97672fa462da6e2f3',2),
 'TodayPage-C-w_VxXR.js':('834cd33921f4bed78b3102b0081ae839265be7e37356919c5834da5dc8cdbef3','e863a7ce3886e1e73205203af8d7becd1180a5dd6a62ecb7b89163eeea0b4472',1),
}
LABELS={'FreshHours--bDdw4uJ.js':'FreshHours','MoneyPage-BqHK4g4i.js':'MoneyPage','TodayPage-C-w_VxXR.js':'TodayPage','index-DFQ0TqCU.js':'index'}
ENTRY='index-DFQ0TqCU.js'
def need(ok,message):
 if not ok: raise ValueError(message)
def main():
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('archive',type=Path);ap.add_argument('preview',type=Path);ap.add_argument('out',type=Path);a=ap.parse_args()
 need(not a.out.exists(),'Fresh output required')
 need(H(a.archive.read_bytes())==OLD['baseArchiveSHA'],'Not exact v253 Library file')
 ledger=json.loads((a.preview/'changed-assets.json').read_text())
 need(ledger=={k:dict(original=x,preview=y,replacements=n) for k,(x,y,n) in APPROVED.items()},'Approval hash drift')
 with ZipFile(a.archive) as z:
  wb=z.read('release/index.js');mb=z.read('release/manifest.json');sw=z.read('release/served-sw.js');index=z.read('release/index.html');f=json.loads(z.read('release/freeze.json'))
  for b,k in ((wb,'baseWorkerSHA'),(mb,'baseManifestSHA'),(sw,'preservedSW')):need(H(b)==OLD[k],k+' mismatch')
  exact={k.rsplit('/',1)[1]:z.read('release'+k) for k,v in f['active'].items() if k.endswith('.js')}
  for k,v in exact.items():need(H(v)==f['active']['/assets/'+k],k+' baseline drift')
  assets={k.rsplit('/',1)[1]:z.read('release'+k) for k in f['active'] if k.endswith('.css')}
  need(len(exact)==11 and len(assets)==5,'Unexpected active graph')
  for k,v in assets.items():need(H(v)==f['active']['/assets/'+k],k+' CSS drift')
 semantic=dict(exact)
 for k,(h0,h1,_) in APPROVED.items():
  b=(a.preview/'public/preview/assets'/k).read_bytes()
  need(H(exact[k])==h0 and H(b)==h1,'Approval contents mismatch for '+k)
  semantic[k]=b
 build=H(J({**{k:H(v) for k,v in semantic.items()},'approvedShell':H(index),'transport':'classic-relative-graph-v1'}).encode())[:16]
 def output(k):
  label=LABELS.get(k,re.sub(r'-[A-Za-z0-9_-]{8}\.js$','',k))
  need(bool(re.fullmatch(r'[A-Za-z0-9_-]+',label)),'Unsafe name '+label)
  return label+'-'+build+'.js'
 names={k:output(k) for k in exact}
 need(len(set(names.values()))==11,'Filename collision')
 def trans(b,mp):
  return re.sub(rb'(\./|/assets/)('+b'|'.join(re.escape(k.encode()) for k in sorted(mp))+rb')', lambda m:m[1]+mp[m[2].decode()].encode(),b)
 files={}
 for k,b in semantic.items():
  payload=trans(b,names)
  need(trans(payload,{v:n for n,v in names.items()})==b,'Non-reference drift '+k)
  need(not any(b'./'+n.encode() in payload for n in names),'Old graph edge '+k)
  files['/assets/'+names[k]]=payload
 newIndex=trans(index,names)
 need(trans(newIndex,{v:k for k,v in names.items()})==index and b'./assets/'+names[ENTRY].encode() in newIndex and index!=newIndex,'Wrong HTML entry')
 shell='/assets/classic-shell-'+build+'.html'
 files[shell]=newIndex
 oldman=json.loads(mb)
 need(len(oldman)==257 and not any(k in oldman for k in files),'Existing asset changed')
 additions={k:{'hash':H((ENC(v)+k.rsplit('.',1)[1]).encode())[:32],'size':len(v)} for k,v in files.items()}
 manifest=J({**oldman,**additions})
 seam='let e=s?a:new URL(`/index.html`,a),t=await i.ASSETS.fetch(new Request(e,{method:r.method}))'
 proposed=seam.replace('/index.html',shell)
 s=wb.decode()
 need(s.count(seam)==1 and proposed not in s,'Unexpected route seam')
 candidate=s.replace(seam,proposed)
 need(candidate.replace(proposed,seam).encode()==wb,'Non-shell worker changed')
 freeze={**OLD,'candidateSHA':H(candidate.encode()),'manifestSHA':H(manifest.encode()),'routePrefix':'/assets/','rootSwitch':True,'preserved':len(oldman),'assetList':additions,'shell':shell,'entry':'/assets/'+names[ENTRY],'build':build,'graph':names,'semanticApproved':ledger}
 packet=gzip.compress(J({'release':freeze,'manifest':manifest,'pairs':[[seam,proposed]],'files':{k:ENC(v) for k,v in files.items()}}).encode(),mtime=0)
 a.out.mkdir(parents=True)
 for k,v in {'index.mjs':candidate.encode(),'manifest.json':manifest.encode(),'freeze.json':J(freeze).encode(),'packet.gz':packet,'packet.sha256':(H(packet)+'\n').encode()}.items():(a.out/k).write_bytes(v)
 for dest,data in [('stage-assets/'+k[1:],v) for k,v in files.items()]+[('legacy-fallback/index.html',index),('legacy-fallback/sw.js',sw)]+[('unchanged-active/assets/'+k,v) for k,v in {**exact,**assets}.items()]:
  target=a.out/dest;target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(data)
 print(J({**{k:v for k,v in freeze.items() if k not in ('assetList','graph','semanticApproved')},'assets':len(files),'packetSHA':H(packet),'packetBytes':len(packet)}))
if __name__=='__main__':main()
