#!/usr/bin/env python3
"""Reproduce the two approved Today metric derivatives from the pinned Classic v257 artifacts."""
from pathlib import Path
import argparse,json
from assemble import OLD,H,BASE_BUILD,HOURS,CSS,BASE_EXACT

APPROVED={HOURS:'bc6aed8bc63db3fac0ad6fdaf47f726b11d56ebb54b51dcaa01f3c52bc1d7a22',CSS:'4978ff80c8bf6ff9d040fe508bf57c99d1c7a51762bcfccebeda1e3fa307d72c'}
LEDGER_SHA='ac6a03fb954a7a918b3f15f41c5d0bf7efb2c568f50d0d209f568ca8fa11c442'

def main():
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('base',type=Path);ap.add_argument('output',type=Path);a=ap.parse_args()
 assert H((a.base/'index.mjs').read_bytes())==OLD['baseWorkerSHA'],'Wrong v257 module'
 assert H((a.base/'packet.gz').read_bytes())==OLD['basePacketSHA'],'Wrong v257 packet'
 assert not a.output.exists(),'Use a new preview output directory'
 original=(a.base/'stage-assets/assets'/HOURS).read_bytes();css=(a.base/'unchanged-active/assets'/CSS).read_bytes()
 assert H(original)==BASE_EXACT[HOURS] and H(css)==BASE_EXACT[CSS],'Original active asset drift'
 s=original.decode()
 needle='Y=He(A?.months??null,K,H,_n),vn='
 change='Y=He(A?.months??null,K,H,_n),todayDay=Array.isArray(nn?.days)?nn.days.find(e=>e.day===Number(H.slice(-2))):null,todaySource=xt===`live`&&ht&&Array.isArray(A?.months)&&(!nn||Array.isArray(nn.days))&&!Number(A?.misplacedRows||0)&&(!todayDay?!W.some(e=>e.date===H&&(!!e.end||!e.start&&!e.unfinished&&Number.isSafeInteger(e.minutes)&&e.minutes>0)):Number.isSafeInteger(todayDay.minutes)&&todayDay.minutes>=0),todayHours=todaySource?(K===H?Y.dayMinutes:He(A.months,H,H,_n).dayMinutes):null,vn='
 assert s.count(needle)==1;s=s.replace(needle,change)
 needle='className:`slip-week`,children:[(0,T.jsxs)(`button`,{className:`slip-week-toggle`'
 change='className:`slip-week`,\"data-today-week\":``,children:[(0,T.jsxs)(`div`,{className:`slip-today`,\"data-today-hours\":``,role:`group\",\"aria-label\":`Сегодня`,children:[(0,T.jsx)(`span`,{\"aria-hidden\":`true`,children:`Сегодня`}),(0,T.jsx)(`strong`,{\"data-today-hours-total\":``,\"aria-description\":todayHours===null?`Нет данных`:g(todayHours),children:todayHours===null?`—`:h(todayHours)})]}),(0,T.jsxs)(`button`,{className:`slip-week-toggle`'
 change=change.replace('role:`group\",','role:`group`,').replace('\"aria-hidden\":`true`','\"aria-hidden\":!0')
 assert s.count(needle)==1;s=s.replace(needle,change)
 new={HOURS:s.encode(),CSS:css+b'\n'+Path(__file__).with_name('today-card.css').read_bytes()}
 assert all(H(b)==APPROVED[k] for k,b in new.items()),'Approved derivative hash drift'
 ledger=json.dumps({'baseBuild':BASE_BUILD,'assets':{k:{'from':BASE_EXACT[k],'to':H(b)} for k,b in new.items()}},indent=2).encode()
 assert H(ledger)==LEDGER_SHA,'Approved ledger hash drift'
 p=a.output/'public/preview/assets';p.mkdir(parents=True)
 for k,b in new.items():(p/k).write_bytes(b)
 (a.output/'changed-assets.json').write_bytes(ledger)
if __name__=='__main__':main()
