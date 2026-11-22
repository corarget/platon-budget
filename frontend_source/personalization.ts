import {isStatScreen,readStatLayouts,statTitle,statWidgetId} from './stat-cards';
import {spacingScale} from './appearance';

type Item = readonly [id: string, label: string];
const items = <T extends readonly Item[]>(...entries:T) => entries;

export const layoutGroups = {
 navigation:items(['overview','Обзор'],['hours','Часы'],['money','Деньги'],['analytics','Аналитика'],['planning','План'],['shopping','Покупки']),
 overviewHeader:items(['date','Сегодняшняя дата'],['add','Быстрое добавление расхода']),
 overview:items(['safe','Безопасно доступно сегодня'],['week','Расходы за 7 дней'],['recent','Последние расходы'],['work','Работа и доход'],['simulator','Симулятор покупки'],['shopping','Список покупок']),
 overviewSafe:items(['amount','Дневной лимит'],['payday','Следующая выплата'],['available','Остаток до выплаты'],['forecast','Прогноз при текущем темпе'],['details','Состав лимита']),
 overviewBreakdown:items(['balance','Баланс по учёту'],['bills','Предстоит оплатить'],['reserve','Резерв']),
 overviewWeek:items(['amount','Сумма за 7 дней'],['previous','Сравнение с предыдущими 7 днями'],['month','Расходы за месяц'],['daily','Средние расходы в день'],['check','Средний чек'],['forecast','Прогноз на месяц'],['unusual','Необычные расходы']),
 overviewWork:items(['today','Сегодня'],['week','С начала недели'],['month','За месяц'],['daily','В рабочий день'],['income','Выплачено в этом месяце'],['rate','За час работы'],['plan','План за рабочий месяц']),
 overviewSimulation:items(['balance','Остаток после покупки'],['safe','Доступно сегодня после покупки'],['goal','Сдвиг срока цели']),
 analytics:items(['totals','Сводка периода'],['trend','Расходы по дням'],['categories','Категории'],['unusual','Необычные расходы'],['work','Работа и доход'],['audit','История изменений']),
 analyticsTotals:items(['spent','Расходы за период'],['previous','Предыдущий период'],['change','Изменение'],['daily','Среднее в день'],['check','Средний чек'],['peak','Самый дорогой день']),
 analyticsWork:items(['today','Часы за сегодня'],['week','Часы за неделю'],['month','Часы за месяц'],['income','Фактически выплачено'],['salary','Плановая зарплата'],['available','Доступно до зарплаты'],['forecast','Прогноз расходов месяца'],['rate','Эффективная ставка']),
 planning:items(['summary','Краткая сводка'],['goals','Цели накоплений'],['envelopes','Виртуальные конверты'],['recurring','Регулярные расходы'],['payday','План до зарплаты'],['simulation','Симулятор покупки']),
 planningSummary:items(['available','Доступно до зарплаты'],['recurring','Регулярные платежи до выплаты']),
 planningPayday:items(['date','Дата выплаты'],['bills','Обязательные и регулярные платежи'],['reserve','Резерв']),
 planningGoals:items(['deadline','Дедлайн и остаток'],['progress','Прогресс накопления'],['weekly','Сколько откладывать в неделю']),
 planningEnvelopes:items(['remaining','Остаток или перерасход'],['progress','Шкала расходов'],['amount','Расходы и лимит']),
 planningRecurring:items(['date','Категория и день списания'],['status','Статус платежа'],['amount','Сумма платежа']),
 planningSimulation:items(['balance','Остаток после покупки'],['goal','Взнос и сдвиг срока цели']),
 moneyEntry:items(['journal','Сегодняшние расходы'],['today','Потрачено сегодня'],['lastWeek','Последние 7 дней'],['period','Потрачено за период'],['days','Расходы по дням']),
 moneyReport:items(['figures','Итоги периода'],['chart','Расходы по дням'],['breakdown','Разбивка расходов']),
 moneyFigures:items(['spent','Потрачено за период'],['opening','В начале периода'],['balance','Остаток или перерасход'],['daily','В среднем в день']),
 moneyChart:items(['trend','График'],['peak','Самые дорогие дни']),
 moneyBreakdown:items(['categories','Список категорий'],['limits','Лимиты периода'],['dayTotal','Сумма за выбранный день']),
 moneyPeriod:items(['spent','Всего потрачено'],['balance','Остаток или перерасход'],['saved','Отложено всего']),
 moneyHistory:items(['count','Количество записей'],['total','Сумма по фильтру'],['dayTotal','Сумма за день']),
 hoursEntry:items(['journal','Сегодняшние записи'],['today','Часы за сегодня'],['week','Часы за неделю'],['month','Месячная сводка']),
 hoursMonth:items(['total','Всего за месяц'],['earnings','Оценка заработка'],['days','Рабочих дней'],['average','В среднем за рабочий день']),
 hoursReport:items(['summary','Месячная сводка'],['chart','Календарь или график'],['breakdown','Разбивка по задачам']),
 hoursFigures:items(['total','Всего за месяц'],['days','Рабочих дней'],['average','В среднем за рабочий день'],['earnings','Оценка заработка']),
 hoursBreakdown:items(['total','Всего за выбранный период'],['share','Доля времени'],['time','Время по задаче']),
 shopping:items(['list','Список покупок'],['summary','Сводка корзины']),
 shoppingList:items(['count','Счётчик покупок']),
 shoppingSummary:items(['total','Стоимость корзины'],['left','Осталось купить']),
 settings:items(['appearance','Оформление'],['budget','Бюджет'],['payments','Apple Pay'],['data','Данные']),
 budgetSettings:items(['salary','Зарплата'],['finance','План до зарплаты'],['limits','Категории и лимиты']),
} as const;

export type Group = keyof typeof layoutGroups;
export type ItemId<G extends Group> = typeof layoutGroups[G][number][0];
export type CardSize = 'auto'|'quarter'|'third'|'half'|'two-thirds'|'three-quarters'|'full';
export type Layout = {order:string[];hidden:string[];sizes?:Record<string,CardSize>;heights?:Record<string,number>;fontSizes?:Record<string,number>;paddings?:Record<string,number>};
export type Layouts = Partial<Record<Group,Layout>>;
export const layoutKey = 'platon.interfaceLayout.v1';
export const layoutEvent = 'platon-layout-change';

export function layoutEntries(group:Group):readonly Item[] {
 return isStatScreen(group)
  ?[...(readStatLayouts()[group]??[]).map(card=>[statWidgetId(card.id),statTitle(card)] as const),...layoutGroups[group]]
  :layoutGroups[group];
}

export function defaultLayout(group:Group):Layout {
 return {order:layoutEntries(group).map(([id])=>id),hidden:[],sizes:{},heights:{},fontSizes:{},paddings:{}};
}

export function moveWidget(group:Group,layout:Layout,available:string[],id:string,target:string):Layout {
 const positions=layout.order.filter(item=>available.includes(item)&&!layout.hidden.includes(item)&&canMoveItem(group,item));
 const from=positions.indexOf(id),to=positions.indexOf(target);
 if(from<0||to<0||from===to)return layout;
 const next=[...positions];
 next.splice(to,0,next.splice(from,1)[0]);
 let index=0;
 return {...layout,order:layout.order.map(item=>positions.includes(item)?next[index++]:item)};
}

const primaryNavigation = new Set(['overview','hours','money']);

export function splitNavigation(menu:string[]) {
 const primary=menu.filter(id=>primaryNavigation.has(id));
 const secondary=menu.filter(id=>!primaryNavigation.has(id));
 return {primary,secondary};
}

export function isWidgetGroup(group:Group) {
 return ['overview','analytics','planning','moneyEntry','moneyReport','hoursEntry','hoursReport','budgetSettings'].includes(group);
}

export function adjacentMovable(group:Group,visible:string[],id:string,direction:'up'|'down'):string|null {
 const movable=visible.filter(item=>canMoveItem(group,item));
 const index=movable.indexOf(id);
 if(index<0)return null;
 return movable[index+(direction==='up'?-1:1)]??null;
}

export function canResizeItem(group:Group,id:string) {
 return ['overview','analytics','planning'].includes(group)&&canMoveItem(group,id);
}

export function canMoveItem(group:Group,id:string) {
 switch(group){
  case 'overviewHeader':
  case 'moneyBreakdown':
   return false;
  case 'moneyEntry':
  case 'hoursEntry':
   return id!=='journal';
  case 'moneyHistory':
   return id!=='dayTotal';
  case 'hoursBreakdown':
   return id!=='total';
  case 'planningGoals':
   return id!=='deadline';
  case 'planningEnvelopes':
  case 'planningRecurring':
   return id!=='amount';
  default:
   return true;
 }
}

export function canHide(group:Group,id:string) {
 return !(group==='navigation'&&primaryNavigation.has(id)||
  group==='settings'&&(id==='personalization'||id==='appearance')||
  group==='shopping'&&id==='list');
}

function normalize(group:Group,value:unknown):Layout {
 const defaults=defaultLayout(group);
 if(!value||typeof value!=='object')return defaults;
 const saved=value as Partial<Layout>;
 const order=Array.isArray(saved.order)?saved.order.filter(id=>defaults.order.includes(id)):[];
 const hidden=Array.isArray(saved.hidden)?saved.hidden.filter(id=>defaults.order.includes(id)&&canHide(group,id)):[];
 const validSizes:CardSize[]=['auto','quarter','third','half','two-thirds','three-quarters','full'];
 const sizes=Object.fromEntries(Object.entries(saved.sizes&&typeof saved.sizes==='object'?saved.sizes:{}).filter(([id,size])=>defaults.order.includes(id)&&validSizes.includes(size as CardSize))) as Record<string,CardSize>;
 const heights=Object.fromEntries(Object.entries(saved.heights&&typeof saved.heights==='object'?saved.heights:{}).filter(([id,height])=>defaults.order.includes(id)&&Number.isInteger(height)&&Number(height)>=1&&Number(height)<=5)) as Record<string,number>;
 const fontSizes=Object.fromEntries(Object.entries(saved.fontSizes&&typeof saved.fontSizes==='object'?saved.fontSizes:{}).filter(([id,size])=>defaults.order.includes(id)&&Number.isInteger(size)&&Number(size)>=12&&Number(size)<=20)) as Record<string,number>;
 const paddings=Object.fromEntries(Object.entries(saved.paddings&&typeof saved.paddings==='object'?saved.paddings:{}).filter(([id,padding])=>defaults.order.includes(id)&&Number.isInteger(padding)&&spacingScale.some(value=>value===Number(padding)))) as Record<string,number>;
 const oldPinned=isStatScreen(group)&&!order.some(id=>id.startsWith('stat:'))?defaults.order.filter(id=>id.startsWith('stat:')):[];
 return {order:[...new Set([...oldPinned,...order,...defaults.order])],hidden:[...new Set(hidden)],sizes,heights,fontSizes,paddings};
}

export function readLayouts():Layouts {
 try {
  const current=JSON.parse(localStorage.getItem(layoutKey)??'null');
  if(current&&typeof current==='object')return current;
  const previous=JSON.parse(localStorage.getItem('platon.dashboardLayout')??'null');
  if(previous)return {overview:normalize('overview',previous)};
 } catch {}
 return {};
}

export function getLayout(group:Group,layouts=readLayouts()):Layout {
 return normalize(group,layouts[group]);
}

export function visibleItems(group:Group,layouts=readLayouts()) {
 const {order,hidden}=getLayout(group,layouts);
 return order.filter(id=>!hidden.includes(id));
}

export function saveLayouts(layouts:Layouts) {
 try {
  localStorage.setItem(layoutKey,JSON.stringify(layouts));
 } catch {
  return false;
 }
 window.dispatchEvent(new Event(layoutEvent));
 return true;
}

export function subscribeLayouts(refresh:()=>void) {
 const onStorage=(event:StorageEvent)=>{
  if(event.key===layoutKey||event.key===null)refresh();
 };
 window.addEventListener(layoutEvent,refresh);
 window.addEventListener('storage',onStorage);
 return ()=>{
  window.removeEventListener(layoutEvent,refresh);
  window.removeEventListener('storage',onStorage);
 };
}

export const layoutScreens = [
 {id:'navigation',label:'Главное меню',groups:[['navigation','Пункты меню']]},
 {id:'overview',label:'Обзор',groups:[['overview','Карточки'],['overviewHeader','Шапка'],['overviewSafe','Дневной лимит'],['overviewBreakdown','Состав лимита'],['overviewWeek','Расходы за 7 дней'],['overviewWork','Работа и доход'],['overviewSimulation','Симулятор покупки']]},
 {id:'analytics',label:'Аналитика',groups:[['analytics','Блоки'],['analyticsTotals','Сводка периода'],['analyticsWork','Работа и доход']]},
 {id:'planning',label:'Планирование',groups:[['planning','Блоки'],['planningSummary','Краткая сводка'],['planningPayday','План до зарплаты'],['planningGoals','Показатели целей'],['planningEnvelopes','Показатели конвертов'],['planningRecurring','Показатели платежей'],['planningSimulation','Симулятор покупки']]},
 {id:'money',label:'Расходы',groups:[['moneyEntry','Экран записи'],['moneyReport','Статистика'],['moneyFigures','Итоги периода'],['moneyChart','График и самые дорогие дни'],['moneyBreakdown','Разбивка расходов'],['moneyPeriod','Карточка расходов за период'],['moneyHistory','Журнал расходов']]},
 {id:'hours',label:'Рабочее время',groups:[['hoursEntry','Экран записи'],['hoursMonth','Месячная сводка на экране записи'],['hoursReport','Статистика'],['hoursFigures','Месячные показатели в статистике'],['hoursBreakdown','Разбивка по задачам']]},
 {id:'shopping',label:'Покупки',groups:[['shopping','Блоки'],['shoppingList','Список покупок'],['shoppingSummary','Сводка корзины']]},
 {id:'settings',label:'Настройки',groups:[['settings','Разделы настроек'],['budgetSettings','Настройки бюджета']]},
] as const satisfies readonly {id:string;label:string;groups:readonly (readonly [Group,string])[]}[];

export type LayoutScreen = typeof layoutScreens[number]['id'];
export const customizeHref = (screen:LayoutScreen) => '#settings/personalization/'+screen;

export function hasVisibleItems(group:Group,except?:string) {
 return visibleItems(group).some(id=>id!==except);
}

export function readChoice<T extends string>(name:string,choices:readonly T[],fallback:T):T {
 try {
  const value=JSON.parse(localStorage.getItem('platon.'+name)??'null');
  return choices.find(item=>item===value)??fallback;
 } catch {
  return fallback;
 }
}
