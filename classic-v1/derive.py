#!/usr/bin/env python3
"""Reproduce exactly three approved V1 derivatives from the pinned archive, without private data."""
import argparse,json
from pathlib import Path
from zipfile import ZipFile
from assemble import APPROVED,H,OLD
rules={
 'FreshHours--bDdw4uJ.js':[
  ('function Ye(){return{date:``,start:``,end:``,category:``,suggestEnd:!0}}','function Ye(){return{date:``,start:``,end:Ze.format(new Date),category:``,suggestEnd:!0}}',1),
  ('!P&&!M.start&&!M.end&&!M.category','!P&&!M.start&&(!M.end||M.suggestEnd)&&!M.category',2),
  ('(M.start||M.end||M.category)','(M.start||M.end&&!M.suggestEnd||M.category)',1),
  ('a.suggestEnd&&(a.end=Qe(a.date,a.start,n))','a.suggestEnd&&(a.end=Qe(a.date,a.start,n)||(!w(a.start)?a.end:``))',1),
  ('placeholder:`—:—`,value:M[e],maxLength:5,onFocus:t?kn:void 0,','value:M[e],maxLength:5,',1),
  ('function kn(){N(e=>e.suggestEnd&&e.end?{...e,end:``,suggestEnd:!1}:e)}','',1),
 ],
 'MoneyPage-BqHK4g4i.js':[
  ('inputMode:`decimal`,autoComplete:`off`,placeholder:`0,00`,value:H','inputMode:`decimal`,autoComplete:`off`,value:H',1),
  ('a?(0,R.jsxs)(`small`,{children:[`Последняя запись`,t.note?` · `+t.note:``]})','a?t.note&&(0,R.jsx)(`small`,{children:t.note})',1),
 ],
 'TodayPage-C-w_VxXR.js':[
  (',!Te&&!Ee&&!De&&!je&&_===`Все`&&(0,L.jsx)(`p`,{children:`Запишите дело через «Добавить».`})','',1),
 ],
}

def main():
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('archive',type=Path);ap.add_argument('output',type=Path);o=ap.parse_args()
 assert H(o.archive.read_bytes())==OLD['baseArchiveSHA'],'Not the approved exact v253 archive'
 assert not o.output.exists(),'Use a new output directory'
 root=o.output/'public/preview/assets';root.mkdir(parents=True)
 changes={}
 with ZipFile(o.archive) as z:
  for name,edits in rules.items():
   raw=z.read('release/assets/'+name);text=raw.decode()
   for old,new,count in edits:
    assert text.count(old)==count,(name,'patch scope drift')
    text=text.replace(old,new)
   patched=text.encode()
   prior,after,n=APPROVED[name]
   assert H(raw)==prior and H(patched)==after and sum(x[2] for x in edits)==n,(name,'approved result drift')
   (root/name).write_bytes(patched)
   changes[name]={'original':prior,'preview':after,'replacements':n}
 (o.output/'changed-assets.json').write_text(json.dumps(changes,indent=2))
if __name__=='__main__':main()
