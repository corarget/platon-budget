#!/usr/bin/env python3
"""Offline assembler for exact v253 Budget -> TOK candidate. Never calls network."""
from pathlib import Path
from zipfile import ZipFile
from hashlib import sha256
from gzip import compress
from base64 import b64encode
import argparse, json, re

H=lambda x:sha256(x).hexdigest()
BASE='0264feca8797ffbf033a7d5a66279b236bbc1d304f10ddbdfd14977ae9ed666c'
BASE_DEPLOYMENT='d17b14d9-488b-498f-8aff-7e11b8313752'
BASE_VERSION='947e2004-1fe1-44eb-9497-41a25328cbb8'
BASE_SOURCE='31f655405ccb686d692a0e6dedd38fe9645b5bfb'
BASE_MANIFEST='4a919d3d13ad05b1ab55a5e9e9dfc830cc7aff08e2d563e93aceae01932c2169'
BASE_WORKER='667a1cdc7d16a95acadaa1d20dc4f7a709bae51d15066de0567b3dd1aaa0a5df'
BASE_SW='d51a2cf57060279c978a43399f05fb6fa622986f31b233625873c57d3496c09a'
ENC=lambda data:b64encode(data).decode('ascii')
JSON=lambda data:json.dumps(data,ensure_ascii=False,separators=(',',':'),sort_keys=True)
EXT=set('html css js mjs json svg png webp jpg jpeg webmanifest woff2 woff txt ico'.split())
PATH=re.compile(r'^[A-Za-z0-9._-]+(?:/[A-Za-z0-9._-]+)*$')
QREF=re.compile(r'''(?P<q>["'])(?P<prefix>\./|/)(?P<path>[A-Za-z0-9_.\-/]+)(?=["'])''')
PUBLIC_HEAD='if(!Rn.has(o)&&!zn.has(o)&&!s&&!c&&!u&&o!==`/connect`)return await i.ASSETS.fetch(r);'
AUTH_HEAD='if(!await v(r,f))return Rn.has(o)||c||u?Vn():t({error:`Открой трекер через личную ссылку.`},401);'
assertion=lambda condition,err: None if condition else (_ for _ in ()).throw(ValueError(err))

def run():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('archive',type=Path);p.add_argument('public',type=Path);p.add_argument('output',type=Path);p.add_argument('--root-switch',action='store_true');a=p.parse_args()
 assertion(a.public.is_dir() and (a.public/'index.html').is_file(),'Missing UI index.html')
 assertion(not a.output.exists(),'Refusing to overwrite an existing output, use a fresh path')
 assertion(H(a.archive.read_bytes())==BASE,'Not exact Library v253 archive')
 with ZipFile(a.archive) as z:
  wb=z.read('release/index.js');mb=z.read('release/manifest.json');sw=z.read('release/served-sw.js');oldhtml=z.read('release/index.html')
  assert H(wb)==BASE_WORKER and H(mb)==BASE_MANIFEST and H(sw)==BASE_SW
  local=sorted(x for x in a.public.rglob('*') if x.is_file() and not x.name.startswith('.'))
  raw={}
  for x in local:
   r=x.relative_to(a.public).as_posix()
   assertion(not x.is_symlink() and PATH.fullmatch(r) and x.suffix.removeprefix('.') in EXT, 'Unexpected asset: '+r)
   assertion(x.stat().st_size<=5*1024*1024,'Asset larger than release budget: '+r)
   raw[r]=x.read_bytes()
  assertion(len(raw)<90,'Unexpected UI scope')
  assetkey=H(JSON({r:H(b) for r,b in raw.items()}).encode())[:16]; url='/tok/'+assetkey+'/'
  modern={}
  for r,b in raw.items():
   if r.endswith(('.html','.js','.mjs','.css','.webmanifest','.json')):
    def replace(m):
     q,path=m.group('q'),m.group('path'); prefix=m.group('prefix')
     local=(Path(r).parent/path).as_posix() if prefix=='./' else path.removeprefix('tok/')
     if prefix=='/' and path in {'tok','tok/','index.html','manifest.json','sw.js','connect','legacy','legacy/'}: return m.group(0)
     if r=='index.html' and local=='manifest.webmanifest': return q+'/manifest.json'
     if r=='index.html' and local=='apple-touch-icon.png': return q+'/logo.png?v=4'
     return q+url+local if local in raw else m.group(0)
    # Known local static references only. In particular /, /connect and API paths stay unchanged.
    b=QREF.sub(replace,b.decode('utf-8')).encode('utf-8')
   modern[url+r]=b
  assertion(all(r.startswith(url) for r in modern),'Unexpected output route')
  assertion(modern[url+'index.html']!=oldhtml,'No UI changes')
  manifest=json.loads(mb)
  assert len(manifest)==257 and not any(k.startswith('/tok') for k in manifest)
  def desc(path,b):
   return dict(hash=H((ENC(b)+path.rsplit('.',1)[1]).encode())[:32],size=len(b))
  additions={path:desc(path,b) for path,b in modern.items()}
  manifest.update(additions)
  assert len(manifest)==257+len(modern)
  final_manifest=JSON(manifest)
  worker=wb.decode('utf-8')
  assertion(worker.count(PUBLIC_HEAD)==1 and worker.count(AUTH_HEAD)==1,'Unknown Worker route seam')
  # / and legacy root use existing auth. Existing legacy SW always installs from /index.html.
  # Never rewrite D1/Sheets/API, connect, old hashed assets, manifest, or service worker code.
  root='o===`/`&&a.searchParams.get(`classic`)!==`1`&&(r.method===`GET`||r.method===`HEAD`)' if a.root_switch else 'false'
  csp="default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; media-src 'self' blob:; worker-src 'self' blob:; manifest-src 'self'"
  routing=('const tokDefault='+root+';const tokShell=o===`/tok`||o===`/tok/`||o===`/tok/index.html`||tokDefault;'
           'const tokFile=o.startsWith(`/tok/`);'
           'const tokOld=o===`/legacy`||o===`/legacy/`;'
           'if(!tokShell&&!tokFile&&!tokOld&&!Rn.has(o)&&!zn.has(o)&&!s&&!c&&!u&&o!==`/connect`)return await i.ASSETS.fetch(r);')
  auth=('if(!await v(r,f))return Rn.has(o)||c||u||tokShell||tokOld?Vn():t({error:`Открой трекер через личную ссылку.`},401);'
        'if(tokShell||tokFile||tokOld){'
        'if(r.method!==`GET`&&r.method!==`HEAD`)return new Response(null,{status:405,headers:{Allow:`GET, HEAD`,"Cache-Control":"no-store"}});'
        'if(tokOld)return new Response(null,{status:303,headers:{Location:`/index.html`,"Cache-Control":"no-store"}});'
        'if(!tokShell&&!'+JSON(list(modern))+'.includes(o))return new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});'
        'let url=new URL(tokShell?`'+url+'index.html`:o,a);'
        'let resp=await i.ASSETS.fetch(new Request(url,{method:r.method}));'
        'if(!tokDefault||resp.status===200){'
        'let h=new Headers(resp.headers);h.set(`Cache-Control`,`private, no-store`);h.set(`X-Frame-Options`,`DENY`);h.set(`X-Content-Type-Options`,`nosniff`);h.set(`Referrer-Policy`,`no-referrer`);h.set(`X-Robots-Tag`,`noindex, nofollow`);'
        'if((tokShell||o.endsWith(`/index.html`))&&resp.ok){h.set(`X-Platon-Tok-Build`,`'+assetkey+'`);h.set(`Content-Security-Policy`,'+JSON(csp)+')}'
        'return new Response(resp.body,{status:resp.status,headers:h})}}')
  candidate=worker.replace(PUBLIC_HEAD,routing).replace(AUTH_HEAD,auth)
  assert candidate.replace(routing,PUBLIC_HEAD).replace(auth,AUTH_HEAD)==worker
  # Candidate transport is a bounded two-replacement patch against SHA-pinned API bytes.
  pairs=[[PUBLIC_HEAD,routing],[AUTH_HEAD,auth]]
  release={'baseVersion':BASE_VERSION,'baseDeployment':BASE_DEPLOYMENT,'baseGithub':BASE_SOURCE,'baseWorkerSHA':BASE_WORKER,'baseManifestSHA':BASE_MANIFEST,'preservedSW':BASE_SW,'candidateSHA':H(candidate.encode()),'manifestSHA':H(final_manifest.encode()),'routePrefix':url,'rootSwitch':a.root_switch,'preserved':257,'assetList':additions}
  packet={'release':release,'manifest':final_manifest,'pairs':pairs,'files':{path:ENC(b) for path,b in modern.items()}}
  packed=compress(JSON(packet).encode(),mtime=0)
  a.output.mkdir(parents=True)
  (a.output/'index.mjs').write_text(candidate)
  (a.output/'manifest.json').write_text(final_manifest)
  (a.output/'freeze.json').write_text(JSON(release))
  (a.output/'packet.gz').write_bytes(packed)
  (a.output/'packet.sha256').write_text(H(packed)+'\n')
  for prefix,files in [('stage-assets',modern),('legacy-fallback',{'/index.html':oldhtml,'/sw.js':sw})]:
   for target,data in files.items():
    out=a.output/prefix/target[1:];out.parent.mkdir(parents=True,exist_ok=True);out.write_bytes(data)
  print(JSON({**release,'assetList':len(modern),'packetBytes':len(packed),'packetSHA':H(packed)}))
if __name__=='__main__': run()
