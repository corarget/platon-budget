// Generated from the deployed tracker bundle by patch-tracker-asset.py.
export const trackerReplacements = [
  [
    "[i,a]=(0,C.useState)(String(e.amount))",
    "[i,a]=(0,C.useState)(e.amount.toFixed(2).replace(\".\",\",\"))"
  ],
  [
    "a.preventDefault();let s=le(i);if(!s)return p(`Введи сумму больше нуля.`)",
    "a.preventDefault();let s=le(normalizeExpenseAmount(i));if(!s)return p(`Введи сумму больше нуля.`)"
  ],
  [
    "inputMode:`decimal`,value:i,onChange:e=>a(e.target.value),required:!0",
    "inputMode:`numeric`,value:i,onChange:e=>a(e.target.value),onBlur:e=>a(normalizeExpenseAmount(e.currentTarget.value)),required:!0"
  ],
  [
    "[y,b]=(0,C.useState)(d.amount)",
    "[y,b]=(0,C.useState)(()=>le(d.amount)?.toFixed(2).replace(\".\",\",\")??d.amount)"
  ],
  [
    "de(`moneyDraft`,{amount:y,date:w,note:te})",
    "de(`moneyDraft`,{amount:normalizeExpenseAmount(y),date:w,note:te})"
  ],
  [
    "let n=le(y);n?e.months[w.slice(0,7)]",
    "let n=le(normalizeExpenseAmount(y));n?e.months[w.slice(0,7)]"
  ],
  [
    "className:`amount-field`,inputMode:`decimal`,placeholder:`0,00`,value:y,onChange:e=>b(e.target.value),required:!0",
    "className:`amount-field`,inputMode:`numeric`,placeholder:`0,00`,value:y,onChange:e=>b(e.target.value),onBlur:e=>b(normalizeExpenseAmount(e.currentTarget.value)),required:!0"
  ],
  [
    ",_e=He(he),ve=(t,n=!1)",
    ",ve=(t,n=!1)"
  ],
  [
    "children:`Сегодня по категориям`",
    "children:`Потрачено сегодня`"
  ],
  [
    ",_e.length?(0,k.jsx)(`div`,{className:`task-list`,children:_e.map(e=>(0,k.jsxs)(`div`,{children:[(0,k.jsxs)(`div`,{children:[(0,k.jsxs)(`span`,{children:[(0,k.jsx)(`i`,{style:{background:xe(e.name)}}),e.name]}),(0,k.jsxs)(`b`,{children:[N(e.amount),` BYN`]})]}),(0,k.jsx)(`div`,{className:`track`,children:(0,k.jsx)(`i`,{style:{width:e.amount/Math.max(.01,ce)*100+`%`,background:xe(e.name)}})})]},e.name))}):(0,k.jsx)(`p`,{className:`muted`,children:`Сегодня расходов пока нет.`})",
    ""
  ],
  [
    "nt=(e,t)=>{ie(n=>({...n,[e]:t,requestId:O?.requestId})),L(``)}",
    "nt=(e,t)=>{\n      const suggestEnd=e===`start`&&!O;\n      const start=suggestEnd&&t.trim().length>=3?be(t):null;\n      const current=start?yt():``;\n      const end=current===start?``:current;\n      ie(previous=>{\n        const next={...previous,[e]:t,requestId:O?.requestId};\n        if(e===`end`)next.endAutofilled=false;\n        if(suggestEnd&&(previous.endAutofilled||!previous.end.trim())){\n          next.end=end;\n          next.endAutofilled=Boolean(end);\n        }\n        return next;\n      });\n      L(``);\n     }"
  ],
  [
    "let r={...D,start:t,end:n,category:et},i=O;",
    "const {endAutofilled,...draftFields}=D;let r={...draftFields,start:t,end:n,category:et},i=O;"
  ],
  [
    "onClick:t=>{if(e!==`end`||D.end.trim()||!be(D.start))return;let n=t.currentTarget,r=yt();nt(`end`,r),requestAnimationFrame(()=>{document.activeElement===n&&n.value===r&&n.setSelectionRange(r.length,r.length)})}",
    "onClick:()=>{if(e===`end`&&D.endAutofilled)nt(`end`,``)}"
  ],
  [
    "onBlur:()=>{let t=be(D[e]);t&&nt(e,t)},required:e===`start`",
    "onBlur:()=>{let t=be(D[e]);t&&t!==D[e]&&nt(e,t)},required:e===`start`"
  ],
  [
    "ie(e=>({...e,start:``,end:``,requestId:void 0})),L(`Начатая запись отменена`)",
    "ie(e=>({...e,start:``,end:``,requestId:void 0,endAutofilled:false})),L(`Начатая запись отменена`)"
  ]
];
