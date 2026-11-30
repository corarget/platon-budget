function applySavedAppearance(){
 try{
  const storageKey="platon.appearance.v2",legacyKey="platon.appearance.violet";
  const appearanceDefaults={
   canvasColor:"#171b1e",panelColor:"#22282b",surfaceColor:"#2b3236",inputColor:"#1c2225",borderColor:"#414c51",
   textColor:"#edf0eb",mutedColor:"#aeb8b1",accentColor:"#b7a06b",backgroundImage:"",
   backgroundOpacity:100,overlayOpacity:0,panelOpacity:96,surfaceOpacity:100,inputOpacity:100,borderOpacity:72,
   blur:0,radius:14,controlRadius:10,shadowOpacity:18
  };
  const parse=key=>{try{return JSON.parse(localStorage.getItem(key)||"null")}catch{return null}};
  let saved=parse(storageKey);
  if(!saved){
   const legacy=parse(legacyKey);
   if(legacy){
    const oldViolet=String(legacy.canvasColor||"").toLowerCase()==="#0a0b0f"&&String(legacy.accentColor||"").toLowerCase()==="#8b5cf6";
    const oldBackground=String(legacy.backgroundImage||"").includes("139 92 246")||String(legacy.backgroundImage||"").includes("167 139 250");
    saved=oldViolet?{
     ...appearanceDefaults,
     backgroundImage:oldBackground?appearanceDefaults.backgroundImage:(legacy.backgroundImage??appearanceDefaults.backgroundImage),
     backgroundOpacity:legacy.backgroundOpacity??appearanceDefaults.backgroundOpacity,
     overlayOpacity:legacy.overlayOpacity??appearanceDefaults.overlayOpacity,
     panelOpacity:legacy.panelOpacity===68?appearanceDefaults.panelOpacity:(legacy.panelOpacity??appearanceDefaults.panelOpacity),
     surfaceOpacity:legacy.surfaceOpacity===88?appearanceDefaults.surfaceOpacity:(legacy.surfaceOpacity??appearanceDefaults.surfaceOpacity),
     inputOpacity:legacy.inputOpacity??appearanceDefaults.inputOpacity,
     borderOpacity:legacy.borderOpacity??appearanceDefaults.borderOpacity,
     radius:legacy.radius===24?appearanceDefaults.radius:(legacy.radius??appearanceDefaults.radius),
     controlRadius:legacy.controlRadius===12?appearanceDefaults.controlRadius:(legacy.controlRadius??appearanceDefaults.controlRadius),
     shadowOpacity:legacy.shadowOpacity===46?appearanceDefaults.shadowOpacity:(legacy.shadowOpacity??appearanceDefaults.shadowOpacity)
    }:{...appearanceDefaults,...legacy};
    localStorage.setItem(storageKey,JSON.stringify(saved));
   }
  }
  const a={...appearanceDefaults,...(saved||{})};
  const rgb=h=>{const s=String(h||"").replace("#","");const v=parseInt(s.length===3?s.split("").map(x=>x+x).join(""):s,16);return [(v>>16)&255,(v>>8)&255,v&255]};
  const luminance=h=>{const c=rgb(h).map(v=>v/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2));return .2126*c[0]+.7152*c[1]+.0722*c[2]};
  const rgba=(h,n)=>{const [r,g,b]=rgb(h);return "rgb("+r+" "+g+" "+b+" / "+Math.max(0,Math.min(1,n))+")"};
  const rawBackground=String(a.backgroundImage||"").trim();
  const backgroundImage=rawBackground?(rawBackground.startsWith("data:")||/^https?:\/\//i.test(rawBackground)?'url("'+rawBackground.replace(/["\\\r\n]/g,"")+'")':rawBackground):"none";
  const root=document.documentElement;
  const vars={
   "--canvas":a.canvasColor,"--panel":rgba(a.panelColor,a.panelOpacity/100),"--surface":rgba(a.surfaceColor,a.surfaceOpacity/100),
   "--input":rgba(a.inputColor,a.inputOpacity/100),"--line":rgba(a.borderColor,a.borderOpacity/100),
   "--ink":a.textColor,"--muted":a.mutedColor,"--accent":a.accentColor,"--pink":a.accentColor,
   "--accent-strong":a.accentColor,"--accent-contrast":luminance(a.accentColor)>.18?"#20231f":"#f2f1eb",
   "--accent-soft":rgba(a.accentColor,.15),"--control-radius":a.controlRadius+"px","--radius":a.radius+"px",
   "--appearance-background-image":backgroundImage,"--background-opacity":String(a.backgroundOpacity/100),
   "--background-overlay":String(a.overlayOpacity/100),"--panel-blur":"0px",
   "--shadow-opacity":String(a.shadowOpacity/100)
  };
  for(const [key,value] of Object.entries(vars))if(value!==undefined&&!String(value).includes("NaN"))root.style.setProperty(key,String(value));
  root.style.colorScheme=luminance(a.canvasColor)<.45?"dark":"light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content",a.canvasColor);
 }catch{}
}
const main = document.getElementById("shopping-app");
if (main) applySavedAppearance();
const unitLabels = { pack: "шт./уп.", kg: "кг", l: "л" };
const icon = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M2 4h3l3 11h10l4-8H6"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></svg>';

function appendNavLink() {
  const nav = document.querySelector(".fresh-app .app-rail nav");
  if (!nav) return false;
  if (nav.querySelector('a[href="/shopping"]')) return true;
  const link = document.createElement("a");
  link.href = "/shopping";
  link.setAttribute("aria-label", "Покупки");
  link.innerHTML = icon + "<span>Покупки</span>";
  const settings = nav.querySelector('a[href="#settings"]');
  nav.insertBefore(link, settings);
  return true;
}

if (!main && !appendNavLink()) {
  const root = document.getElementById("root");
  if (root) {
    const observer = new MutationObserver(() => {
      if (appendNavLink()) observer.disconnect();
    });
    observer.observe(root,{childList:true,subtree:true});
  }
}
const packUnit = String.raw`(?:шт(?:ук[аи]?)?|уп(?:ак(?:ов(?:ка|ки|ок|ку))?)?|пачк[аиу]|пачек|бутылк[аиу]|бутылок)\.?`;
const measureUnit = String.raw`(?:кг|килограмм(?:а|ов)?|г(?:р(?:амм(?:а|ов)?)?)?|мл|миллилитр(?:а|ов)?|л(?:итр(?:а|ов)?)?)`;
const explicitCount = new RegExp(String.raw`(?<![\p{L}\d.,])(\d+(?:[.,]\d{1,3})?)\s*${packUnit}(?![\p{L}\d])`, "iu");
const trailingMultiplier = new RegExp(String.raw`[×хx*]\s*(\d+)(?:\s*${packUnit})?$`, "iu");
const packageMultiplier = new RegExp(String.raw`(?<![\p{L}\d.,])(\d+)\s*[×хx*]\s*(?=\d+(?:[.,]\d{1,3})?\s*${measureUnit}(?![\p{L}\d]))`, "iu");
const measuredAmount = new RegExp(String.raw`(?<![\p{L}\d.,])(\d+(?:[.,]\d{1,3})?)\s*(${measureUnit})\.?(?![\p{L}\d])`, "iu");

function parseProductLine(text, packageSize) {
  const packages = text.match(trailingMultiplier) ?? text.match(packageMultiplier) ?? text.match(explicitCount);
  const count = packages ?? text.match(/(?<![№#])\s+(\d+)$/u);
  const metric = text.match(measuredAmount);
  const measure = count || metric?.[0] === packageSize ? null : metric;
  const leadingCount = count || metric ? null : text.match(/^(\d+)\s+(?=[\p{L}])(?!проц\b|процент|пр(?:\.|\s|$))/iu);
  const found = count ?? measure ?? leadingCount;
  if (!found) return { name:text };

  const name = (text.slice(0, found.index) + " " + text.slice(found.index + found[0].length))
    .replace(/^[\s,;]+|[\s,;]+$/g, "").replace(/\s{2,}/g, " ");
  if (!/\p{L}/u.test(name)) return { name:text };
  const value = Number(found[1].replace(",", "."));
  if (!measure) return { name, value, unit:packages ? "pack" : undefined };

  const measureName = measure[2].toLowerCase();
  const liquid = /^(?:л|мл|миллилитр)/u.test(measureName);
  const small = /^(?:г|мл|миллилитр)/u.test(measureName);
  return { name, value:small ? value / 1000 : value, unit:liquid ? "l" : "kg" };
}

if (main) initializeShopping();

function initializeShopping() {
  const list = document.getElementById("shopping-rows");
  const status = document.getElementById("shopping-status");
  const form = document.getElementById("shopping-add");
  const empty = document.getElementById("shopping-empty");
  const clearButton = document.getElementById("shopping-clear");
  let clearing = false;
  const feedback = new Map();
  const suggestions = new Map();
  const pricePreviews = new Map();
  const lookedUpAt = new Map();
  const lookingUp = new Set();
  let items = [];
  let editor = null;
  let loadVersion = 0;
  let refreshing;
  const money = cents => (cents / 100).toLocaleString("ru-RU", { minimumFractionDigits:2, maximumFractionDigits:2 }) + " BYN";
  const date = new Intl.DateTimeFormat("ru-RU", { day:"numeric", month:"long", year:"numeric", timeZone:"Europe/Minsk" });
  const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[char]);
  const decimal = value => String(value).replace(".", ",");
  const unitOptions = Object.entries(unitLabels).map(([key, label]) =>
    '<option value="' + key + '">' + label + "</option>").join("");

  function bindEditorName(form) {
    const fields = form.elements;
    const unitField = fields.unit;
    let source = fields.name.value.trim();
    const packageSize = source.match(measuredAmount)?.[0];
    let parsed = { name:source };
    let prior;
    function name() {
      const text = fields.name.value.trim();
      if (source === text) return parsed.name;
      const next = parseProductLine(text, packageSize);
      if (next.value !== undefined) {
        prior ??= { value:fields.amount.value, unit:unitField.value };
        if (next.value !== parsed.value || next.unit !== parsed.unit) {
          fields.amount.value = decimal(next.value);
          if (next.unit) unitField.value = next.unit;
          else if (unitField.value === parsed.unit) unitField.value = prior.unit;
        }
      } else if (prior) {
        if (fields.amount.value === decimal(parsed.value)) fields.amount.value = prior.value;
        if (unitField.value === parsed.unit) unitField.value = prior.unit;
        prior = undefined;
      }
      source = text;
      parsed = next;
      return parsed.name;
    }
    form.addEventListener("input", event => { if (event.target === fields.name) name(); });
    return name;
  }

  function valueOf(item, quote = item.quote) {
    if (!quote) return null;
    if (quote.basis === item.unit) return { cents: Math.round(quote.priceCents * item.qty / 1000) };
    if (quote.basis === "pack" && quote.pack?.unit === item.unit) {
      const packs = Math.ceil(item.qty / quote.pack.milli);
      return { cents: quote.priceCents * packs, packs };
    }
    return null;
  }

  function offerDescription(quote, showProduct = true) {
    const price = money(quote.priceCents) + "/" + unitLabels[quote.basis];
    if (quote.source === "manual") return "Цена вручную · " + price;
    const store = { edostavka:"Е-доставка", green:"Green", sosedi:"Соседи" }[quote.source] ?? "Каталог";
    const source = quote.snapshot ? store + " · сохранённая цена" : store;
    const when = Number.isFinite(Date.parse(quote.checkedAt)) ? ", " + date.format(new Date(quote.checkedAt)) : "";
    return (showProduct ? quote.label + " · " : "") + price + " · " + source + when;
  }

  function productSpecs(quote) {
    if (!quote || quote.source === "manual") return "";
    const brand = quote.brand?.trim() ?? "";
    const brandOrLabel = brand || quote.label || "";
    const shortName = /(?<![\p{L}\d])(?:л[еэ]йс|lay['’]?s)(?![\p{L}\d])/iu.test(brandOrLabel) ? "Лейс"
      : /(?<![\p{L}\d])савушкин(?![\p{L}\d])/iu.test(brandOrLabel) ? "Савушкин"
      : brand;
    const pack = quote.pack;
    let size = "";
    if (pack?.milli > 0 && (pack.unit === "kg" || pack.unit === "l")) {
      const large = pack.milli >= 1000;
      const unit = pack.unit === "kg" ? (large ? "кг" : "г") : (large ? "л" : "мл");
      size = decimal(large ? pack.milli / 1000 : pack.milli) + " " + unit;
    } else if (quote.basis === "kg") size = "Весовой товар";
    else if (quote.basis === "l") size = "На розлив";
    return [shortName, size].filter(Boolean).join(" · ");
  }

  function rowMarkup(item, value) {
    const q = item.quote;
    const mismatch = q && !value ? "Цена указана за другую единицу." : "";
    const title = item.displayName ?? item.name;
    const specs = productSpecs(q);
    const detail = q ? offerDescription(q, false) : feedback.get(item.id) || "Цена пока неизвестна";
    const url = q?.url ?? (q?.source === "edostavka" && Number.isSafeInteger(q.id) ? "https://edostavka.by/product/" + q.id : "");
    const link = /^https:\/\/(?:edostavka\.by|green-dostavka\.by|sosedi-dostavka\.by)\//.test(url)
      ? '<a class="shopping-source-link" href="' + esc(url) + '" aria-label="' + esc("Открыть товар: " + q.label) + '" target="_blank" rel="noopener noreferrer">Открыть товар ↗</a>' : "";
    return `<div class="shopping-row-main">
      <div class="shopping-item"><strong class="shopping-item-name">${esc(title)}</strong>
        ${specs ? '<div class="shopping-product-specs">' + esc(specs) + '</div>' : ""}
        <div class="muted">${decimal(item.qty / 1000)}${item.autoUnit ? "" : " " + unitLabels[item.unit]}${value?.packs ? " · к покупке " + value.packs + " уп." : ""}</div>
      </div>
      <div class="shopping-subtotal">${value ? money(value.cents) : "—"}</div>
      <div class="shopping-row-buttons">
        <button type="button" class="shopping-check" data-action="toggle" aria-pressed="${item.checked}">${item.checked ? "✓ Куплено" : "Купил"}</button>
        <button type="button" class="quiet danger" data-action="delete" aria-label="Удалить ${esc(title)}">Удалить</button>
      </div>
    </div>
    <div class="shopping-detail">${esc(detail)}${link}${q?.difference ? '<div class="shopping-price-note">Близкий вариант: ' + esc(q.difference) + "</div>" : ""}
      ${mismatch ? '<div class="shopping-price-note">' + mismatch + "</div>" : ""}
    </div>
    <button type="button" class="quiet shopping-edit-trigger" data-action="edit" aria-expanded="${editor?.id === item.id}">Редактировать</button>
    ${!q && !item.checked && feedback.get(item.id) !== "Ищу цену…" ? '<button type="button" class="quiet shopping-edit-trigger" data-action="' + (suggestions.has(item.id) ? "show-options" : "retry-price") + '">' + (suggestions.has(item.id) ? "Посмотреть варианты" : "Найти цену") + '</button>' : ""}`;
  }

  function render() {
    const previous = new Map(Array.from(list.children, row => [row.dataset.id, row]));
    let all = 0, left = 0, unpriced = 0, leftUnpriced = 0, checked = 0;
    for (const [index, saved] of items.entries()) {
      const preview = pricePreviews.get(saved.id);
      const item = preview?.saved === saved ? preview.item : saved;
      const value = valueOf(item);
      all += value?.cents ?? 0;
      if (!value) unpriced++;
      if (item.checked) checked++;
      else if (!value) leftUnpriced++;
      else left += value.cents;

      let row = previous.get(item.id);
      if (!row) {
        row = document.createElement("article");
        row.dataset.id = item.id;
        row.append(document.createElement("div"));
      }
      row.className = "shopping-row" + (item.checked ? " is-checked" : "");
      const markup = rowMarkup(item, value);
      if (row.summaryMarkup !== markup) {
        row.firstElementChild.innerHTML = markup;
        row.summaryMarkup = markup;
      }
      if (list.children[index] !== row) list.insertBefore(row, list.children[index] ?? null);
      previous.delete(item.id);
    }
    for (const [id, row] of previous) {
      if (editor?.id === id) editor = null;
      suggestions.delete(id);
      row.remove();
    }
    document.getElementById("shopping-total").textContent = !items.length || items.length > unpriced ? money(all) : "—";
    document.getElementById("shopping-total-note").textContent = unpriced
      ? `Позиций без цены: ${unpriced} · без доставки` : "По позициям с ценой · без доставки";
    const remaining = items.length - checked;
    document.getElementById("shopping-left").textContent = remaining
      ? (remaining > leftUnpriced ? money(left) : "—") : "0,00 BYN";
    document.getElementById("shopping-check-count").textContent = items.length ? `${checked} из ${items.length} куплено` : "";
    clearButton.disabled = clearing || items.length === 0;
    empty.hidden = items.length > 0;
    empty.textContent = "Пока пусто. Добавь первый продукт.";
  }

  async function request(path, body) {
    const response = await fetch(path, body === undefined ? { cache:"no-store" } : {
      method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify(body),
    });
    const result = await response.json().catch(()=>null);
    if (!response.ok || !result) throw new Error(result?.error || "Не удалось синхронизировать список.");
    return result;
  }

  async function load() {
    const version = ++loadVersion;
    const { items:next } = await request("/api/shopping");
    if (version === loadVersion) {
      items = next;
      render();
    }
  }

  async function change(body) {
    await request("/api/shopping", body);
    await load();
  }

  function amount(value, unit) {
    const raw = String(value).trim().replace(",", ".");
    if (!/^\d+(?:\.\d{1,3})?$/.test(raw)) throw new Error("Введи количество числом, например 1,5.");
    const qty = Math.round(Number(raw) * 1000);
    if (qty <= 0 || qty > 1_000_000) throw new Error("Укажи количество больше нуля и до 1000.");
    if (unit === "pack" && qty % 1000) throw new Error("Для штук и упаковок укажи целое количество.");
    return qty;
  }

  function manualQuote(input, unit) {
    const raw = input.value.trim().replace(",", ".");
    if (!raw) return null;
    const priceCents = Math.round(Number(raw) * 100);
    if (!/^\d+(?:\.\d{1,2})?$/.test(raw) || priceCents <= 0 || priceCents > 1_000_000) {
      throw new Error("Укажи цену за единицу в BYN, например 3,29.");
    }
    return { source:"manual", basis:unit, priceCents };
  }

  function find(name, mode = "") {
    return request("/api/shopping/price?q=" + encodeURIComponent(name) + (mode ? "&" + mode + "=1" : ""));
  }

  function missingPrice(unavailable) {
    return unavailable ? "Магазины сейчас не отвечают." : "Точного совпадения в доступных магазинах нет.";
  }

  async function estimate(item, retry = false, prefetched) {
    const attempt = JSON.stringify([item.id, item.name, item.unit, item.autoUnit, item.qty]);
    const recent = Date.now() - (lookedUpAt.get(attempt) ?? -Infinity) < 30_000;
    if (item.quote || item.checked || editor?.id === item.id || lookingUp.has(attempt) || (!retry && recent)) return;
    lookingUp.add(attempt);
    feedback.set(item.id, "Ищу цену…");
    render();
    async function applyResult({ products, unavailable }, pending) {
      const current = items.find(row => row.id === item.id);
      if (!current || current.quote || current.checked || current.name !== item.name
        || current.unit !== item.unit || current.autoUnit !== item.autoUnit || current.qty !== item.qty
        || editor?.id === item.id) return true;
      const eligible = products.filter(product => product.eligible !== false);
      const compatible = eligible.find(product => valueOf(current, product));
      const inferUnit = current.autoUnit === true || (current.legacyDefault === true && !compatible);
      const offer = inferUnit ? eligible.find(product =>
        product.basis !== "pack" || (current.autoUnit && current.qty % 1000 === 0)) : compatible;
      if (offer) {
        pricePreviews.set(item.id, { saved:current, item:{ ...current, quote:offer,
          unit:inferUnit ? offer.basis : current.unit, autoUnit:false } });
        render();
        try {
          await change({ action:"estimate", id:item.id, name:item.name, unit:item.unit, inferUnit,
            quote:offer, checkedAt:offer.checkedAt });
          suggestions.delete(item.id);
          feedback.delete(item.id);
        } finally {
          pricePreviews.delete(item.id);
        }
        return true;
      }
      if (products.some(product => current.autoUnit || valueOf(current, product))) {
        suggestions.set(item.id, { name:current.name, products, unavailable });
        feedback.set(item.id, "Найдены похожие товары.");
      } else if (!pending && !suggestions.has(item.id)) {
        feedback.set(item.id, products.length ? "Найденные товары продаются в другой единице." : missingPrice(unavailable));
      }
      render();
      return false;
    }
    try {
      const quick = await (prefetched ?? find(item.name, "quick").catch(() => null));
      const quickLive = quick?.products?.filter(product => product.snapshot !== true) ?? [];
      if (quickLive.length && await applyResult({ ...quick, products:quickLive }, true)) return;
      const live = await find(item.name, retry ? "fresh" : "");
      const freshProducts = live.products.filter(product => product.snapshot !== true);
      await applyResult({ ...live, products:freshProducts.length ? freshProducts : live.products }, false);
    } catch (error) {
      if (!suggestions.has(item.id)) feedback.set(item.id, error.message);
    } finally {
      lookingUp.delete(attempt);
      lookedUpAt.set(attempt, Date.now());
      if (feedback.get(item.id) === "Ищу цену…") feedback.delete(item.id);
      render();
    }
  }

  async function estimateUnpriced() {
    const unpriced = items.filter(item => !item.quote && !item.checked);
    for (let index = 0; index < unpriced.length; index += 2) {
      await Promise.all(unpriced.slice(index, index + 2).map(item => estimate(item)));
    }
  }

  function refreshShopping() {
    refreshing ??= load().then(estimateUnpriced).finally(() => { refreshing = null; });
    return refreshing;
  }

  function closeEditor(restoreFocus = false) {
    if (!editor) return;
    const row = editor.form.closest("[data-id]");
    editor.form.remove();
    editor = null;
    render();
    if (restoreFocus) row?.querySelector('[data-action="edit"]')?.focus();
  }

  function openEditor(item, row, showOptions = false) {
    if (editor?.id === item.id) {
      if (!showOptions) closeEditor(true);
      return;
    }
    closeEditor();
    const form = document.createElement("form");
    form.className = "shopping-edit";
    const manual = item.quote?.source === "manual" ? decimal(item.quote.priceCents / 100) : "";
    form.innerHTML = `<label class="shopping-edit-name">Название<input name="name" value="${esc(item.name)}" required maxlength="100"></label>
      <label>Количество<input name="amount" value="${decimal(item.qty / 1000)}" required maxlength="9" inputmode="decimal"></label>
      <label>Единица<select name="unit"><option value="auto">Авто</option>${unitOptions}</select></label>
      <label>Цена за единицу, BYN<input name="price" value="${manual}" maxlength="9" inputmode="decimal" placeholder="Вручную"></label>
      <div class="shopping-edit-catalog">
        <button type="button" class="quiet" data-action="find">Обновить варианты</button>
        <div class="shopping-edit-quote"></div>
        <div class="shopping-options" aria-label="Варианты в магазинах"></div>
      </div>
      <p class="shopping-status" role="status"></p>
      <div class="shopping-edit-buttons">
        <button type="submit" class="primary">Сохранить</button>
        <button type="button" class="quiet" data-action="cancel">Отмена</button>
      </div>`;
    form.elements.unit.value = item.autoUnit ? "auto" : item.unit;
    editor = {
      id:item.id, form, productName:bindEditorName(form), initialName:item.name, initialUnit:item.unit,
      quote:item.quote && item.quote.source !== "manual" ? item.quote : null, products:[], lookup:0,
    };
    row.append(form);
    renderEditorQuote(editor);
    const result = suggestions.get(item.id);
    if (result?.name === item.name) renderOptions(editor, item.name, result);
    render();
    if (!window.matchMedia("(pointer: coarse)").matches) form.elements.name.focus();
    // Show the best saved/live offer immediately; other variants stay collapsed below it.
    void findInEditor(editor, form.querySelector('[data-action="find"]')).catch(error => reportEdit(editor, error));
  }

  function renderEditorQuote(draft) {
    const hint = draft.form.querySelector(".shopping-edit-quote");
    const { quote, form, initialName, selectedName } = draft;
    const keep = (selectedName ?? initialName) === draft.productName();
    hint.textContent = quote && keep && !form.elements.price.value.trim()
      ? offerDescription(quote) + (quote.difference ? " · " + quote.difference : "") : "";
  }

  function conciseOffer(product) {
    if (!product || product.source === "manual") return "Цена вручную";
    const raw = String(product.label || "").replace(/\\s+/gu, " ").trim();
    const brand = String(product.brand || "").trim();
    const size = product.pack?.milli > 0
      ? ((product.pack.milli >= 1000 ? product.pack.milli / 1000 : product.pack.milli).toLocaleString("ru-RU") + " " +
        (product.pack.unit === "kg" ? (product.pack.milli >= 1000 ? "кг" : "г") : (product.pack.milli >= 1000 ? "л" : "мл")))
      : "";
    const productName = raw.split(/[,·]/u)[0].trim() || raw;
    const store = { edostavka:"Е-доставка", green:"Green", sosedi:"Соседи" }[product.source] ?? "Каталог";
    return [brand, productName, size, store].filter(Boolean).join(" · ");
  }

  function renderOptions(draft, name, { products, unavailable }) {
    const unit = draft.form.elements.unit.value;
    const options = draft.form.querySelector(".shopping-options");
    options.replaceChildren();
    const compatible = unit === "auto" ? products : products.filter(p => valueOf({ unit, qty:1000 }, p));
    const firstByStore = new Map();
    for (const product of compatible) {
      if (!firstByStore.has(product.source)) firstByStore.set(product.source, product);
    }
    const matches = [...firstByStore.values(), ...compatible.filter(p => firstByStore.get(p.source) !== p)].slice(0, 12);
    draft.products = matches;
    draft.query = name;
    if (!matches.length) {
      options.textContent = products.length ? "Варианты есть, но в другой единице." : missingPrice(unavailable);
      return;
    }

    const best = matches[0];
    draft.quote = best;
    draft.selectedName = name;
    if (draft.form.elements.unit.value === "auto") draft.form.elements.unit.value = best.basis;
    const selected = document.createElement("button");
    selected.type = "button";
    selected.className = "shopping-selected-offer";
    selected.dataset.action = "select";
    selected.dataset.option = "0";
    selected.innerHTML = "<strong>" + esc(conciseOffer(best)) + "</strong><span>" +
      esc(money(best.priceCents) + "/" + unitLabels[best.basis]) + "</span>";
    options.append(selected);

    if (matches.length > 1) {
      const details = document.createElement("details");
      details.className = "shopping-other-options";
      const summary = document.createElement("summary");
      summary.textContent = "Другие варианты (" + (matches.length - 1) + ")";
      details.append(summary);
      for (let index = 1; index < matches.length; index++) {
        const product = matches[index];
        const option = document.createElement("button");
        option.type = "button";
        option.className = "shopping-option";
        option.dataset.action = "select";
        option.dataset.option = String(index);
        option.innerHTML = "<strong>" + esc(conciseOffer(product)) + "</strong><span>" +
          esc(money(product.priceCents) + "/" + unitLabels[product.basis]) + "</span>";
        details.append(option);
      }
      options.append(details);
    }
    renderEditorQuote(draft);
  }

  async function findInEditor(draft, button) {
    const { form } = draft;
    const name = draft.productName();
    if (!name) throw new Error("Укажи название продукта.");
    const options = form.querySelector(".shopping-options");
    const lookup = ++draft.lookup;
    button.disabled = true;
    button.textContent = "Ищу…";
    options.replaceChildren();
    try {
      const quick = await find(name, "quick").catch(() => null);
      if (editor !== draft || lookup !== draft.lookup) return;
      if (quick?.products.length) renderOptions(draft, name, quick);
      const live = await find(name, "fresh");
      if (editor !== draft || lookup !== draft.lookup) return;
      if (live.products.length || !quick?.products.length) renderOptions(draft, name, live);
    } finally {
      if (lookup === draft.lookup) {
        button.disabled = false;
        button.textContent = "Обновить варианты";
      }
    }
  }

  function report(error) { status.textContent = error.message; }
  function reportEdit(draft, error) { draft.form.querySelector(".shopping-status").textContent = error.message; }

  clearButton.addEventListener("click", async () => {
    if (clearButton.disabled || !items.length || !window.confirm("Удалить все позиции из корзины?")) return;
    const ids = items.map(item => item.id);
    clearing = true;
    clearButton.disabled = true;
    status.textContent = "";
    try {
      await change({ action:"clear", ids });
      form.elements.name.focus();
    } catch (error) {
      report(error);
    } finally {
      clearing = false;
      clearButton.disabled = items.length === 0;
    }
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const submit = form.querySelector('[type="submit"]');
    if (submit.disabled) return;
    submit.disabled = true;
    status.textContent = "";
    try {
      const input = form.elements.name;
      const parsed = parseProductLine(input.value.trim());
      const unit = parsed.unit ?? "auto";
      const item = { id:crypto.randomUUID(), name:parsed.name, unit, qty:amount(parsed.value ?? 1, unit) };
      const quick = find(item.name, "quick").catch(() => null);
      await change({ action:"add", ...item });
      form.reset();
      input.focus();
      const saved = items.find(entry => entry.id === item.id);
      if (saved) void estimate(saved, false, quick);
    } catch (error) { report(error); }
    finally { submit.disabled = false; }
  });

  list.addEventListener("click", async event => {
    const button = event.target.closest("[data-action]");
    if (!button || button.disabled) return;
    const row = button.closest("[data-id]");
    const item = items.find(entry => entry.id === row?.dataset.id);
    if (!item) return;
    const action = button.dataset.action;
    const draft = editor?.id === item.id ? editor : null;
    status.textContent = "";
    try {
      if (action === "edit" || action === "show-options") openEditor(item, row, action === "show-options");
      else if (action === "retry-price") await estimate(item, true);
      else if (action === "cancel") closeEditor(true);
      else if (action === "find" && draft) await findInEditor(draft, button);
      else if (action === "select" && draft) {
        const offer = draft.products[Number(button.dataset.option)];
        if (!offer) return;
        draft.lookup++;
        const search = draft.form.querySelector('[data-action="find"]');
        search.disabled = false;
        search.textContent = "Найти цены в магазинах";
        draft.quote = offer;
        draft.selectedName = draft.query;
        if (draft.form.elements.unit.value === "auto") draft.form.elements.unit.value = offer.basis;
        draft.form.elements.price.value = "";
        draft.form.querySelector(".shopping-options").replaceChildren();
        renderEditorQuote(draft);
      } else if (action === "toggle" || action === "delete") {
        button.disabled = true;
        await change(action === "toggle" ? { action, id:item.id, checked:!item.checked } : { action, id:item.id });
        if (action === "delete") feedback.delete(item.id);
      }
    } catch (error) {
      if (action === "find" && draft && editor === draft) reportEdit(draft, error);
      else report(error);
    } finally {
      if (action !== "find") button.disabled = false;
    }
  });

  list.addEventListener("input", event => {
    if (!editor || event.target.form !== editor.form) return;
    renderEditorQuote(editor);
    if (event.target.name === "name" || event.target.name === "unit") {
      editor.lookup++;
      editor.products = [];
      editor.form.querySelector(".shopping-options").replaceChildren();
      const button = editor.form.querySelector('[data-action="find"]');
      button.disabled = false;
      button.textContent = "Найти цены в магазинах";
    }
  });

  list.addEventListener("submit", async event => {
    event.preventDefault();
    const draft = editor;
    if (event.target !== draft?.form) return;
    const submit = draft.form.querySelector('[type="submit"]');
    if (submit.disabled) return;
    submit.disabled = true;
    reportEdit(draft, { message:"" });
    try {
      const fields = draft.form.elements;
      const name = draft.productName();
      if (!name) throw new Error("Укажи название продукта.");
      const offer = (draft.selectedName ?? draft.initialName) === name ? draft.quote : null;
      const selectedUnit = fields.unit.value;
      const manual = manualQuote(fields.price, selectedUnit === "auto" ? draft.initialUnit : selectedUnit);
      const quote = manual ?? offer;
      const unit = selectedUnit === "auto" && quote ? quote.basis : selectedUnit;
      const qty = amount(fields.amount.value, unit);
      if (draft.selectedName === name && quote === offer && offer && !valueOf({ unit, qty }, offer)) {
        throw new Error("Для выбранной цены измени единицу или введи цену вручную.");
      }
      await change({ action:"edit", id:draft.id, name, qty, unit, quote, checkedAt:quote?.checkedAt });
      if (editor === draft) closeEditor(true);
      const saved = items.find(item => item.id === draft.id);
      if (saved) void estimate(saved);
    } catch (error) { reportEdit(draft, error); }
    finally { submit.disabled = false; }
  });

  refreshShopping().catch(error => { empty.textContent = "Не удалось загрузить список."; report(error); });
  const refreshVisible = () => {
    if (document.visibilityState === "visible") refreshShopping().catch(report);
  };
  window.addEventListener("focus", refreshVisible);
  window.addEventListener("online", refreshVisible);
  window.addEventListener("pageshow", event => { if (event.persisted) refreshVisible(); });
  document.addEventListener("visibilitychange", refreshVisible);
}
