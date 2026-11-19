from pathlib import Path
import json

root = Path(__file__).resolve().parents[1]
base = root / "cloudflare-pages-budget/site/assets/index-TQ9kY0oO.js"
target = root / "cloudflare-pages-budget/src/tracker-patch.generated.mjs"
original = base.read_text()
replacements = [
    ('[i,a]=(0,C.useState)(String(e.amount))',
     '[i,a]=(0,C.useState)(e.amount.toFixed(2).replace(".",","))'),
    ('a.preventDefault();let s=le(i);if(!s)return p(`Введи сумму больше нуля.`)',
     'a.preventDefault();let s=le(normalizeExpenseAmount(i));if(!s)return p(`Введи сумму больше нуля.`)'),
    ('inputMode:`decimal`,value:i,onChange:e=>a(e.target.value),required:!0',
     'inputMode:`numeric`,value:i,onChange:e=>a(e.target.value),onBlur:e=>a(normalizeExpenseAmount(e.currentTarget.value)),required:!0'),
    ('[y,b]=(0,C.useState)(d.amount)',
     '[y,b]=(0,C.useState)(()=>le(d.amount)?.toFixed(2).replace(".",",")??d.amount)'),
    ('de(`moneyDraft`,{amount:y,date:w,note:te})',
     'de(`moneyDraft`,{amount:normalizeExpenseAmount(y),date:w,note:te})'),
    ('let n=le(y);n?e.months[w.slice(0,7)]',
     'let n=le(normalizeExpenseAmount(y));n?e.months[w.slice(0,7)]'),
    ('className:`amount-field`,inputMode:`decimal`,placeholder:`0,00`,value:y,onChange:e=>b(e.target.value),required:!0',
     'className:`amount-field`,inputMode:`numeric`,placeholder:`0,00`,value:y,onChange:e=>b(e.target.value),onBlur:e=>b(normalizeExpenseAmount(e.currentTarget.value)),required:!0'),
    (',_e=He(he),ve=(t,n=!1)', ',ve=(t,n=!1)'),
    ('children:`Сегодня по категориям`', 'children:`Потрачено сегодня`'),
]

# Only the daily banner uses this category breakdown. Match the exact
# generated block so that the history, reports, and hours remain intact.
summary = original.index('children:`Сегодня по категориям`')
start = original.index(',_e.length?', summary)
end = original.index(']}),(0,k.jsx)(Ye,{data:e,date:M()', start)
category_rows = original[start:end]
assert 'children:_e.map' in category_rows
replacements.append((category_rows, ''))

replacements.extend([
    ('nt=(e,t)=>{ie(n=>({...n,[e]:t,requestId:O?.requestId})),L(``)}',
     """nt=(e,t)=>{
      const suggestEnd=e===`start`&&!O;
      const start=suggestEnd&&t.trim().length>=3?be(t):null;
      const current=start?yt():``;
      const end=current===start?``:current;
      ie(previous=>{
        const next={...previous,[e]:t,requestId:O?.requestId};
        if(e===`end`)next.endAutofilled=false;
        if(suggestEnd&&(previous.endAutofilled||!previous.end.trim())){
          next.end=end;
          next.endAutofilled=Boolean(end);
        }
        return next;
      });
      L(``);
     }"""),
    ('let r={...D,start:t,end:n,category:et},i=O;',
     'const {endAutofilled,...draftFields}=D;let r={...draftFields,start:t,end:n,category:et},i=O;'),
    ('onClick:t=>{if(e!==`end`||D.end.trim()||!be(D.start))return;let n=t.currentTarget,r=yt();nt(`end`,r),requestAnimationFrame(()=>{document.activeElement===n&&n.value===r&&n.setSelectionRange(r.length,r.length)})}',
     'onClick:()=>{if(e===`end`&&D.endAutofilled)nt(`end`,``)}'),
    ('onBlur:()=>{let t=be(D[e]);t&&nt(e,t)},required:e===`start`',
     'onBlur:()=>{let t=be(D[e]);t&&t!==D[e]&&nt(e,t)},required:e===`start`'),
    ('ie(e=>({...e,start:``,end:``,requestId:void 0})),L(`Начатая запись отменена`)',
     'ie(e=>({...e,start:``,end:``,requestId:void 0,endAutofilled:false})),L(`Начатая запись отменена`)'),
])

for before, _ in replacements:
    if original.count(before) != 1:
        raise ValueError(f"Expected exactly one match in {base.name}: {before[:100]}")

target.write_text(
    "// Generated from the deployed tracker bundle by patch-tracker-asset.py.\n"
    "export const trackerReplacements = "
    + json.dumps(replacements, ensure_ascii=False, indent=2) + ";\n"
)
