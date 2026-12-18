#!/usr/bin/env python3
"""Emit a SHA-pinned, additive Git Tree manifest; no remote Git calls or writes."""
from pathlib import Path
import argparse, json, hashlib, re
MAIN='615b21b2e84bc828227ff2fdfc222787b8b1d9c9'
TXT={'.html','.js','.mjs','.css','.txt','.svg','.webmanifest','.json','.md','.py'}
SEC=re.compile(rb'-----BEGIN (?:RSA |OPENSSH |EC |DSA )?PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{28,}|github_pat_[A-Za-z0-9_]{40,}|AIza[A-Za-z0-9_-]{33}|sk-(?:proj-)?[A-Za-z0-9_-]{24,}|AKIA[A-Z0-9]{16}')
def gitsha(b):return hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()
def norm(p):
 b=p.read_bytes()
 if p.suffix in TXT: b=('\n'.join(l.rstrip(' \t') for l in b.decode().splitlines()).rstrip('\n')+'\n').encode()
 return b
def main():
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('base',type=Path);ap.add_argument('polish',type=Path);ap.add_argument('out',type=Path);a=ap.parse_args()
 assert not a.out.exists(), 'Fresh output only'
 assert (a.base/'public/index.html').is_file() and (a.polish/'public/index.html').is_file()
 parked=('repack.py','stage.js','switch.js','render-stage.py','readback.js','check.mjs','mock-stage.mjs','mock-switch.mjs','README.md','repo-plan.py')
 files={p.relative_to(a.polish).as_posix():p for d in ('public','test') for p in (a.polish/d).rglob('*') if p.is_file() and not p.name.startswith('.')}
 if (a.polish/'dev.mjs').is_file():files['dev.mjs']=a.polish/'dev.mjs'
 files.update({f'release/polish/{s}':Path(__file__).with_name(s) for s in parked})
 rows=[]
 for name,p in sorted(files.items()):
  assert not p.is_symlink() and (p.suffix not in TXT or not SEC.search(p.read_bytes())),f'Forbidden content {name}'
  b=norm(p);old=a.base/name
  if old.is_file() and b==old.read_bytes():continue
  o=a.out/'blobs'/name;o.parent.mkdir(parents=True,exist_ok=True);o.write_bytes(b)
  rows.append({'path':'tok/'+name,'expectedOldGitBlob':gitsha(old.read_bytes()) if old.is_file() else None,'gitBlob':gitsha(b),'sha256':hashlib.sha256(b).hexdigest(),'bytes':len(b),'mode':'100644'})
 assert rows and all(not row['path'].startswith('tok/public/.') for row in rows)
 # Materialize the exact merged directory for packaging. If the review checkout dropped
 # a file intentionally, do not erase it silently; leave that base blob unchanged.
 basemap={p.relative_to(a.base).as_posix():p for d in ('public','test') for p in (a.base/d).rglob('*') if p.is_file() and not p.name.startswith('.')}
 for name,p in sorted({**basemap,**files}.items()):
  if not (name.startswith(('public/','test/')) or name=='dev.mjs'):continue
  o=a.out/'merged-tok'/name;o.parent.mkdir(parents=True,exist_ok=True)
  o.write_bytes(norm(p) if name in files else p.read_bytes())
 # Explicit additive diff: files not supplied keep existing blobs/paths.
 (a.out/'repo-tree-plan.json').write_text(json.dumps({'repo':'corarget/platon-budget','branch':'main','expectedParent':MAIN,'mode':'no delete, no CI/workflow changes, fast-forward only','entries':rows},ensure_ascii=False,indent=2)+'\n')
 print(json.dumps({'new':sum(r['expectedOldGitBlob'] is None for r in rows),'changed':sum(r['expectedOldGitBlob'] is not None for r in rows),'gitHead':MAIN,'plan':str(a.out/'repo-tree-plan.json')}))
if __name__=='__main__':main()
