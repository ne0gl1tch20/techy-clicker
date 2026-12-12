const localeModules = import.meta.glob('../locales/*.json', { eager: true, import: 'default' });
const dictionaries = Object.fromEntries(Object.entries(localeModules).map(([path, value]) => [path.split('/').pop().replace('.json',''), value]));
const sourceText = new WeakMap();
const sourceAttributes = new WeakMap();
let activeLanguage = 'en';
let observer;

const languageNames = {
  en:'English', fil:'Filipino', es:'Español', fr:'Français', de:'Deutsch',
  'pt-BR':'Português (Brasil)', ja:'日本語', ko:'한국어', 'zh-CN':'简体中文',
  'zh-TW':'繁體中文', id:'Bahasa Indonesia', th:'ไทย', vi:'Tiếng Việt',
  ru:'Русский', ar:'العربية', hi:'हिन्दी', tr:'Türkçe', it:'Italiano',
  nl:'Nederlands', pl:'Polski', uk:'Українська', bn:'বাংলা', ms:'Bahasa Melayu'
};

function dictionary() {
  return dictionaries[activeLanguage] || dictionaries.en || {};
}
export function t(source, values = {}) {
  let result = dictionary()[source] ?? dictionaries.en?.[source] ?? source;
  for (const [key, value] of Object.entries(values)) result = result.replaceAll('{'+key+'}', String(value));
  return result;
}
function translateTextNode(node) {
  if (!node.parentElement || node.parentElement.closest('script,style,code,pre,[data-i18n-skip]')) return;
  if (!sourceText.has(node)) sourceText.set(node, node.nodeValue);
  const original = sourceText.get(node);
  const leading = original.match(/^\s*/)?.[0] || '';
  const trailing = original.match(/\s*$/)?.[0] || '';
  const key = original.trim();
  if (!key) return;
  const translated = t(key);
  const next = leading + translated + trailing;
  if (node.nodeValue !== next) node.nodeValue = next;
}
function translateElement(element) {
  if (!(element instanceof Element) || element.closest('[data-i18n-skip]')) return;
  const attrs = ['placeholder','aria-label','title'];
  let originals = sourceAttributes.get(element);
  if (!originals) { originals = {}; sourceAttributes.set(element, originals); }
  for (const attr of attrs) {
    if (!element.hasAttribute(attr)) continue;
    if (!(attr in originals)) originals[attr] = element.getAttribute(attr);
    const translated = t(originals[attr]);
    if (element.getAttribute(attr) !== translated) element.setAttribute(attr, translated);
  }
}
export function translateTree(root = document) {
  if (root instanceof Element) translateElement(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) translateTextNode(node);
  if (root.querySelectorAll) root.querySelectorAll('*').forEach(translateElement);
}
export function setLanguage(language) {
  if (language === 'auto') {
    const device = (navigator.languages?.[0] || navigator.language || 'en').replace('_','-');
    const exact = Object.keys(dictionaries).find(code => code.toLowerCase() === device.toLowerCase());
    const base = device.split('-')[0].toLowerCase();
    activeLanguage = exact || (base === 'zh' ? (device.toLowerCase().includes('tw') || device.toLowerCase().includes('hk') ? 'zh-TW' : 'zh-CN') : dictionaries[base] ? base : base === 'pt' && dictionaries['pt-BR'] ? 'pt-BR' : 'en');
  } else {
    activeLanguage = dictionaries[language] ? language : 'en';
  }
  document.documentElement.lang = activeLanguage;
  document.documentElement.dir = ['ar'].includes(activeLanguage) ? 'rtl' : 'ltr';
  translateTree(document);
  return activeLanguage;
}
export function getLanguage() { return activeLanguage; }
export function getLanguages() {
  return Object.entries(languageNames).map(([code, name]) => ({ code, name }));
}
export function initI18n(language = 'en') {
  setLanguage(language);
  if (observer) observer.disconnect();
  observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'characterData') translateTextNode(record.target);
      for (const node of record.addedNodes || []) {
        if (node.nodeType === Node.TEXT_NODE) translateTextNode(node);
        else if (node.nodeType === Node.ELEMENT_NODE) translateTree(node);
      }
      if (record.type === 'attributes') translateElement(record.target);
    }
  });
  observer.observe(document.body, { subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:['placeholder','aria-label','title'] });
}
