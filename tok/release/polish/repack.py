#!/usr/bin/env python3
"""Offline UI overlay on the exact live v254. Does not read Git/Cloudflare or mutate production."""
from pathlib import Path
from base64 import b64encode
from hashlib import sha256
from gzip import compress
import argparse, json, re

H=lambda x:sha256(x).hexdigest()
ENC=lambda data:b64encode(data).decode('ascii')
JSON=lambda data:json.dumps(data,ensure_ascii=False,separators=(',',':'),sort_keys=True)
OLD={
 'baseVersion':'0bd57009-23b0-49ba-ad86-087d4d9156bb',
 'baseDeployment':'542749ef-3143-443a-a39a-9a6e140b7801',
 'baseGithub':'615b21b2e84bc828227ff2fdfc222787b8b1d9c9',
 'baseManifestSHA':'3bb771b9df8ffa67c8f559ba2cd5f04dece7f91132fd498a6d8b903711a2e586',
 'baseWorkerSHA':'389500c1c0544a25ac0dc3044ff60cdaa3aae4d45be08e19c6b4e3adefaa184e',
 'preservedSW':'d51a2cf57060279c978a43399f05fb6fa622986f31b233625873c57d3496c09a',
 'basePacketSHA':'5c455a68be5ded2e5ee7473954e285ccf61a8111f52a552dcd235a19c54c3310',
 'latestStale':'ef5aadcc-c57e-4d24-9f6f-d5c0b06dd932',
}
EXT=set('html css js mjs json svg png webp jpg jpeg webmanifest woff2 woff txt ico'.split())
PATH=re.compile(r'^[A-Za-z0-9._-]+(?:/[A-Za-z0-9._-]+)*$')
QREF=re.compile(r'''(?P<q>["'])(?P<prefix>\./|/)(?P<path>[A-Za-z0-9_.\-/]+)(?=["'])''')
RESERVED={'tok','tok/','index.html','manifest.json','sw.js','connect','legacy','legacy/'}
def need(x,message):
 if not x: raise ValueError(message)
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('base',type=Path);p.add_argument('public',type=Path);p.add_argument('out',type=Path);a=p.parse_args()
 need(not a.out.exists(),'Use a new output directory')
 f=json.loads((a.base/'freeze.json').read_text())
 wb=(a.base/'index.mjs').read_bytes();mb=(a.base/'manifest.json').read_bytes();sw=(a.base/'legacy-fallback/sw.js').read_bytes()
 for file,key in ((wb,'baseWorkerSHA'),(mb,'baseManifestSHA'),(sw,'preservedSW'),((a.base/'packet.gz').read_bytes(),'basePacketSHA')):
  need(H(file)==OLD[key],'Pinned '+key+' mismatch')
 m=json.loads(mb)
 need(len(m)==305 and f['routePrefix']=='/tok/54cef262b80eb42d/' and f['rootSwitch'] is True and len(f['assetList'])==48,'Unexpected base mount')
 need(all(m.get(k)==v for k,v in f['assetList'].items()),'Core manifest mismatch')
 raw={}
 for file in sorted(a.public.rglob('*')):
  if not file.is_file() or file.name.startswith('.'):continue
  name=file.relative_to(a.public).as_posix()
  need(not file.is_symlink() and PATH.fullmatch(name) and file.suffix.removeprefix('.') in EXT and file.stat().st_size<=5*1024*1024,'Unexpected file '+name)
  b=file.read_bytes()
  # Normalize text the same for reproducible checkout-to-asset transport.
  if file.suffix in ('.html','.js','.mjs','.css','.txt','.svg','.webmanifest','.json'):
   b=('\n'.join(l.rstrip(' \t') for l in b.decode().splitlines()).rstrip('\n')+'\n').encode()
  raw[name]=b
 need('index.html' in raw and 5<len(raw)<90,'Missing index or out of scope')
 key=H(JSON({k:H(b) for k,b in raw.items()}).encode())[:16]; url='/tok/'+key+'/'
 new={}
 for name,b in raw.items():
  if name.endswith(('.html','.js','.mjs','.css','.webmanifest','.json')):
   def reference(mt):
    q,path,prefix=mt['q'],mt['path'],mt['prefix']
    rel=(Path(name).parent/path).as_posix() if prefix=='./' else path.removeprefix('tok/')
    if prefix=='/' and path in RESERVED:return mt.group()
    if name=='index.html' and rel=='manifest.webmanifest':return q+'/manifest.json'
    if name=='index.html' and rel=='apple-touch-icon.png':return q+'/logo.png?v=4'
    return q+url+rel if rel in raw else mt.group()
   b=QREF.sub(reference,b.decode()).encode()
  new[url+name]=b
 shell=new[url+'index.html'].decode()
 for ref in re.findall(r"""(?:src|href)=["']([^"']+)["']""",shell):
  target=ref.partition('?')[0]
  if target.startswith('/tok/'):need(target in new,'Broken shell asset '+target)
  need(not target.startswith(('https://','http://','//')),'Unexpected external shell asset '+target)
 need('href="/manifest.json"' in shell and '/logo.png?v=4' in shell,'Legacy install identity drift')
 need(not any(k in m for k in new),'No-op or collision with an existing build')
 additions={k:{'hash':H((ENC(b)+k.rsplit('.',1)[1]).encode())[:32],'size':len(b)} for k,b in new.items()}
 manifest=JSON({**m,**additions})
 prefix=f['routePrefix']
 old_allow='!'+JSON(sorted(f['assetList']))+'.includes(o)'
 new_allow='!'+JSON(sorted([*f['assetList'],*new]))+'.includes(o)'
 pairs=[
  [old_allow,new_allow],
  ['tokShell?`'+prefix+'index.html`:o','tokShell?`'+url+'index.html`:o'],
  ['h.set(`X-Platon-Tok-Build`,`'+prefix.split('/')[2]+'`)','h.set(`X-Platon-Tok-Build`,`'+key+'`)'],
 ]
 s=wb.decode()
 for k,v in pairs:
  need(s.count(k)==1,'Original Worker seam drift')
  s=s.replace(k,v)
 check=s
 for k,v in reversed(pairs):
  need(check.count(v)==1,'Candidate seam drift')
  check=check.replace(v,k)
 need(check.encode()==wb,'Non-UI Worker bytes changed')
 release={**OLD,'candidateSHA':H(s.encode()),'manifestSHA':H(manifest.encode()),'routePrefix':url,'rootSwitch':True,'preserved':len(m),'priorAssetList':f['assetList'],'assetList':additions}
 packet=compress(JSON({'release':release,'manifest':manifest,'pairs':pairs,'files':{path:ENC(b) for path,b in new.items()}}).encode(),mtime=0)
 a.out.mkdir(parents=True)
 for name,b in {'index.mjs':s.encode(),'manifest.json':manifest.encode(),'freeze.json':JSON(release).encode(),'packet.gz':packet,'packet.sha256':(H(packet)+'\n').encode()}.items():(a.out/name).write_bytes(b)
 for name,b in new.items():
  p=a.out/'stage-assets'/name[1:];p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
 for sub in ('index.html','sw.js'):
  p=a.out/'legacy-fallback'/sub;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes((a.base/'legacy-fallback'/sub).read_bytes())
 print(JSON({**{k:v for k,v in release.items() if not k.endswith('AssetList')},'assetList':len(new),'packetBytes':len(packet),'packetSHA':H(packet)}))
if __name__=='__main__':main()
