import { readFat } from "./catalog-match.mjs";

export const catalogOrigins = {
  edostavka: "https://edostavka.by",
  green: "https://green-dostavka.by",
  sosedi: "https://sosedi-dostavka.by",
};

const dairy = "/catalog/molochnye-produkty-syr-yajca";
const produce = "/catalog/ovoshi-frukty-griby-zelen-yagody";
const grains = "/catalog/makarony-krupy-muka/krupy-bobovye";
const sweets = "/catalog/konditerskie-izdeliya/konfety-shokolad-pasty";
const categories = [
  [/\bflash\b|энергетик|энергетич/u, null, "energetiki"],
  [/чипс|lays|lay s|pringles/u, null, "sneki-i-zakuski"],
  [/пельмен|вареник|равиол/u, "/catalog/green-kitchen/pelmeni-vareniki-ravioli/", "polufabrikati"],
  [/морожен|пломбир|эскимо/u, null, "morozhenoe"],
  [/творог|сырок/u, dairy + "/tvorog-tvorozhnye-izdeliya/tvorog/", "tvorog"],
  [/питьев.*йогурт|йогурт.*питьев/u, dairy + "/jogurt/jogurt-pitevoj/", "yogurt-desserts"],
  [/йогурт|теос|teos/u, dairy + "/jogurt/jogurt/", "yogurt-desserts"],
  [/сметан|сливки/u, dairy + "/smetana-slivki/", "molochka"],
  [/кефир|ряженк/u, dairy + "/kefir-kislomolochnye-napitki/", "molochka"],
  [/молок/u, dairy + "/moloko/moloko/", "molochka"],
  [/яйц/u, dairy + "/yajco-kurinoe-perepelinoe/", "yaitsa"],
  [/сыр/u, dairy + "/syry/", "siri"],
  [/сливочн.*масло|масло.*сливочн/u, dairy + "/maslo-slivochnoe-margarin/maslo-slivochnoe/", "maslo"],
  [/банан/u, produce + "/frukty/banan/", "frukti-ovoshchi-zelen"],
  [/яблок/u, produce + "/frukty/yabloko/", "frukti-ovoshchi-zelen"],
  [/груш/u, produce + "/frukty/grusha/", "frukti-ovoshchi-zelen"],
  [/апельсин|мандарин|виноград|лимон|киви|авокадо|фрукт/u, produce + "/frukty/", "frukti-ovoshchi-zelen"],
  [/картофел/u, produce + "/ovoshi/kartofel/", "frukti-ovoshchi-zelen"],
  [/огурц|огурек|помидор|томат|морков|капуст|овощ/u, produce + "/ovoshi/", "frukti-ovoshchi-zelen"],
  [/манн/u, grains + "/krupa-mannaya/", "krupi-i-muka"],
  [/гречнев/u, grains + "/krupa-grechnevaya/", "krupi-i-muka"],
  [/^рис(?:\s|$)/u, grains + "/ris/", "krupi-i-muka"],
  [/овсян|хлопья/u, "/catalog/hlopya-kashi-bystroe-pitanie/hlopya-kashi/hlopya/", "zavtraki"],
  [/круп|пшен|перлов|мука/u, "/catalog/makarony-krupy-muka/", "krupi-i-muka"],
  [/макарон|спагетти|паста.*тверд/u, "/catalog/makarony-krupy-muka/makarony/", "makaroni-i-pasti"],
  [/хлеб|батон(?!чик)/u, "/catalog/hlebobulochnye-izdeliya/hleb-baton/", "khleb-i-vipechka"],
  [/nutella|арахис.*паст|шоколад.*паст/u, sweets + "/shokoladnaya-arahisovaya-pasta/", "shokoladnye-i-orehovye-pasty"],
  [/kinder (?:choco fresh|pingui|молочный ломтик)/u, null, "yogurt-desserts"],
  [/kinder|snickers|батончик/u, sweets + "/shokoladnye-batonchiki/", "chocolate_baton"],
  [/шоколад/u, sweets + "/shokolad/", "shokolad"],
  [/кофе|чай|какао/u, "/catalog/kofe-chaj-kakao/", "chai-i-kofe"],
  [/сахар|соль/u, "/catalog/masla-specii-sahar/sahar-sol/", "sugar_salt"],
];

export function marketCategories(term) {
  const family = categories.find(([pattern]) => pattern.test(term));
  if (!family) return [];
  return [
    ...(family[1] ? [{ source:"green", url:new URL(family[1], catalogOrigins.green) }] : []),
    { source:"sosedi", url:new URL("/categories/" + family[2], catalogOrigins.sosedi) },
  ];
}

export function catalogProductUrl(source, id, path) {
  if (source === "edostavka" && Number.isSafeInteger(id) && id > 0) {
    return catalogOrigins.edostavka + "/product/" + id;
  }
  if (typeof path !== "string" || path.length > 250) return undefined;
  if (source === "green" && /^\/product\/[a-z0-9.-]+\/$/i.test(path)) return catalogOrigins.green + path;
  if (source === "sosedi" && /^\/products\/[a-z0-9.-]+$/i.test(path)) return catalogOrigins.sosedi + path;
  return undefined;
}

export function productDetails(manufacturer, brand) {
  const clean = value => typeof value === "string"
    ? value.replace(/\s+/gu, " ").trim().replace(/"([^"]+)"/gu, "«$1»") : "";
  const company = clean(manufacturer).split(/(?:,\s*|\s+)\d{5,7}(?=\s|,|$)/u)[0].replace(/[,.\s]+$/u, "");
  const tradeName = clean(brand);
  return {
    ...(/\p{L}/u.test(company) && !/^\d{5,7}(?:\s|,|$)/u.test(company) ? {manufacturer:company.slice(0, 160)} : {}),
    ...(/\p{L}/u.test(tradeName) ? {brand:tradeName.slice(0, 100)} : {}),
  };
}

function packageSize(label) {
  const match = /(?:^|[^\p{L}\d.,])(\d+(?:[.,]\d{1,3})?)\s*(кг|мл|л|гр?)(?![\p{L}\d])/iu.exec(label);
  if (!match) return null;
  const unit = match[2].toLowerCase();
  const multiplier = unit === "кг" || unit === "л" ? 1000 : 1;
  const milli = Math.round(Number(match[1].replace(",", ".")) * multiplier);
  return milli > 0 ? { unit:unit === "л" || unit === "мл" ? "l" : "kg", milli } : null;
}

function marketOffer(source, id, title, priceCents, basis, pack, slug) {
  if (!Number.isSafeInteger(id) || id <= 0 || typeof title !== "string" || !title.trim()
      || !Number.isInteger(priceCents) || priceCents <= 0 || priceCents > 1_000_000) return null;
  const label = title.trim().replaceAll("\u00ad", "").slice(0, 250);
  const path = source === "green" ? "/product/" + slug + "/" : "/products/" + slug;
  const url = typeof slug === "string" && catalogProductUrl(source, id, path);
  return { source, id, label, priceCents, basis, pack, fat:readFat(label), ...(url ? { path, url } : {}) };
}

export function greenOffer(product) {
  const stock = product?.storeProduct;
  if (!stock || product.adultOnly || stock.storeId !== 2 || stock.isActive !== true || !(stock.balance > 0)) return null;
  const { id, title, quantityLabel, volume, slug } = product;
  const basis = quantityLabel === "кг" ? "kg" : quantityLabel === "л" ? "l" : quantityLabel === "шт" ? "pack" : null;
  if (!basis) return null;
  const price = stock.priceWithSale > 0 ? stock.priceWithSale : stock.price;
  const pack = basis === "pack" ? packageSize(volume ?? "") ?? packageSize(title ?? "") : null;
  const offer = marketOffer("green", id, title, price, basis, pack, slug);
  if (!offer) return null;
  const brand = Array.isArray(product.brand?.data) ? Object.fromEntries(product.brand.data) : product.brand;
  return { ...offer, ...productDetails(product.producer || product.manufacturer, brand?.title ?? brand) };
}

export function sosediOffer(product) {
  if (product?.status !== 1 || !(product.qty > 0) || product.isAgeContent) return null;
  const { productId, name, weight, liter, isWeightGoods, price, priceDiscount, pricePerKg, slug } = product;
  const basis = isWeightGoods === 1 ? "kg" : isWeightGoods === 0 ? "pack" : null;
  if (!basis) return null;
  const discounted = priceDiscount > 0 && priceDiscount < price;
  const availablePrice = basis === "kg"
    ? (discounted && weight > 0 ? priceDiscount / Number(weight) : pricePerKg)
    : discounted ? priceDiscount : price;
  const size = packageSize(name ?? "") ?? (liter > 0 ? {unit:"l",milli:Math.round(liter * 1000)}
    : weight > 0 ? {unit:"kg",milli:Math.round(weight * 1000)} : null);
  const offer = marketOffer("sosedi", productId, name, Math.round(availablePrice * 100), basis, basis === "pack" ? size : null, slug);
  return offer ? { ...offer, ...productDetails(product.manufacturer || product.manufacturerTranslate, product.brand?.name ?? product.brand) } : null;
}

function readGreenState(html) {
  const script = /<script\b[^>]*\bid=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i.exec(html);
  if (!script) throw new Error("Green catalogue state missing");
  return JSON.parse(JSON.parse(script[1]).props.initialState);
}

export function parseGreenSearch(html, term) {
  const pairs = readGreenState(html).search?.data;
  if (!Array.isArray(pairs)) throw new Error("Green search state missing");
  const search = Object.fromEntries(pairs);
  if (search.searchValue !== term) throw new Error("Green search query mismatch");
  const results = search.products?.data ?? search.allProducts?.data;
  if (!Array.isArray(results)) {
    if (search.productsCount === 0) return [];
    throw new Error("Green search results missing");
  }
  return results.map(result => {
    const product = Array.isArray(result?.data) ? Object.fromEntries(result.data) : result;
    const stock = product?.storeProduct;
    if (!product || !stock) return null;
    return greenOffer({
      ...product,
      storeProduct: Array.isArray(stock.data) ? Object.fromEntries(stock.data) : stock,
    });
  }).filter(Boolean);
}

function rawMarketProducts(source, html) {
  if (source === "green") {
    const state = readGreenState(html);
    const catalog = Object.fromEntries(state.catalog.data);
    const groups = catalog.productsByCategory?.data;
    if (!Array.isArray(groups) || !groups.length) throw new Error("Green category missing");
    const selected = groups.find(([id]) => id === catalog.selectedCategoryId);
    return selected && Array.isArray(selected[1]?.items)
      ? selected[1].items
      : groups.flatMap(([, group]) => Array.isArray(group?.items) ? group.items : []);
  }
  const script = /<script\b[^>]*>\s*window\.SERVER_DATA\s*=\s*([\s\S]*?)<\/script>/i.exec(html);
  if (!script) throw new Error("Sosedi catalogue state missing");
  const state = JSON.parse(script[1].trim().replace(/;$/, ""));
  if (state.darkstore?.id !== 1 || !Array.isArray(state.category?.[1])) throw new Error("Sosedi Minsk category missing");
  return state.category[1].flatMap(group => Array.isArray(group.products) ? group.products : []);
}

export function parseMarketCategory(source, html) {
  const adapt = source === "green" ? greenOffer : sosediOffer;
  return rawMarketProducts(source, html).map(adapt).filter(Boolean);
}
