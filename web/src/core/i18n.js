const localeModules = import.meta.glob('../locales/*.json', { eager: true, import: 'default' });
const dictionaries = Object.fromEntries(Object.entries(localeModules).map(([path, value]) => [path.split('/').pop().replace('.json',''), value]));
const sourceText = new WeakMap();
const renderedText = new WeakMap();
const sourceAttributes = new WeakMap();
const renderedAttributes = new WeakMap();
let nativeDialogsPatched = false;
let activeLanguage = 'en';
let observer;

const languageNames = {
  en:'English', fil:'Filipino', es:'Spanish', fr:'French', de:'German',
  'pt-BR':'Portuguese (Brazil)', ja:'Japanese', ko:'Korean', 'zh-CN':'Chinese (Simplified)',
  'zh-TW':'Chinese (Traditional)', id:'Indonesian', th:'Thai', vi:'Vietnamese',
  ru:'Russian', ar:'Arabic', hi:'Hindi', tr:'Turkish', it:'Italian',
  nl:'Dutch', pl:'Polish', uk:'Ukrainian', bn:'Bengali', ms:'Malay'
};
const localeTags = { en:'en-US', fil:'fil-PH', es:'es-ES', fr:'fr-FR', de:'de-DE', 'pt-BR':'pt-BR', ja:'ja-JP', ko:'ko-KR', 'zh-CN':'zh-CN', 'zh-TW':'zh-TW', id:'id-ID', th:'th-TH', vi:'vi-VN', ru:'ru-RU', ar:'ar', hi:'hi-IN', tr:'tr-TR', it:'it-IT', nl:'nl-NL', pl:'pl-PL', uk:'uk-UA', bn:'bn-BD', ms:'ms-MY' };

function dictionary() { return dictionaries[activeLanguage] || dictionaries.en || {}; }
export function t(source, values = {}) {
  let result = dictionary()[source] ?? dictionaries.en?.[source] ?? source;
  for (const [key, value] of Object.entries(values)) result = result.replaceAll('{'+key+'}', String(value));
  return result;
}
function translateTextNode(node) {
  if (!node.parentElement || node.parentElement.closest('script,style,code,pre,[data-i18n-skip]')) return;
  const current = node.nodeValue;
  const original = current === renderedText.get(node) ? sourceText.get(node) : current;
  if (original == null) return;
  sourceText.set(node, original);
  const leading = original.match(/^\\s*/)?.[0] || '';
  const trailing = original.match(/\\s*$/)?.[0] || '';
  const key = original.trim();
  if (!key) return;
  const next = leading + t(key) + trailing;
  renderedText.set(node, next);
  if (current !== next) node.nodeValue = next;
}
function translateElement(element) {
  if (!(element instanceof Element) || element.closest('[data-i18n-skip]')) return;
  const attrs = ['placeholder','aria-label','aria-description','aria-valuetext','title','alt','data-tooltip','data-placeholder'];
  if (element instanceof HTMLInputElement && ['button','submit','reset'].includes(element.type)) attrs.push('value');
  let originals = sourceAttributes.get(element);
  let rendered = renderedAttributes.get(element);
  if (!originals) { originals = {}; sourceAttributes.set(element, originals); }
  if (!rendered) { rendered = {}; renderedAttributes.set(element, rendered); }
  for (const attr of attrs) {
    if (!element.hasAttribute(attr)) continue;
    const current = element.getAttribute(attr);
    const original = current === rendered[attr] ? originals[attr] : current;
    originals[attr] = original;
    const translated = t(original);
    rendered[attr] = translated;
    if (current !== translated) element.setAttribute(attr, translated);
  }
}
export function translateTree(root = document) {
  if (root instanceof Element) translateElement(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) translateTextNode(node);
  if (root.querySelectorAll) root.querySelectorAll('*').forEach(translateElement);
}
function resolveLanguage(language) {
  if (language === 'auto') {
    const device = (navigator.languages?.[0] || navigator.language || 'en').replace('_','-');
    const exact = Object.keys(dictionaries).find(code => (localeTags[code] || code).toLowerCase() === device.toLowerCase() || code.toLowerCase() === device.toLowerCase());
    const base = device.split('-')[0].toLowerCase();
    return exact || (base === 'zh' ? (device.toLowerCase().includes('tw') || device.toLowerCase().includes('hk') ? 'zh-TW' : 'zh-CN') : dictionaries[base] ? base : base === 'pt' && dictionaries['pt-BR'] ? 'pt-BR' : 'en');
  }
  if (language === 'en-US') return 'en';
  return dictionaries[language] ? language : 'en';
}
export function setLanguage(language) {
  activeLanguage = resolveLanguage(language);
  document.documentElement.lang = localeTags[activeLanguage] || activeLanguage;
  document.documentElement.dir = activeLanguage === 'ar' ? 'rtl' : 'ltr';
  translateTree(document);
  return activeLanguage;
}
export function getLanguage() { return activeLanguage; }
export function getLocalizationCoverage(language = activeLanguage) {
  const code = resolveLanguage(language);
  const locale = dictionaries[code] || {};
  const english = dictionaries.en || {};
  const keys = Object.keys(english).filter(key => !['locale_code','locale_language','locale_native_name','test'].includes(key));
  const missing = keys.filter(key => typeof locale[key] !== 'string' || !locale[key].trim());
  const fallback = code === 'en' ? [] : keys.filter(key => !missing.includes(key) && locale[key] === english[key]);
  const translated = keys.length - missing.length - fallback.length;
  return {
    language: code,
    translated,
    total: keys.length,
    percentage: keys.length ? Math.round(translated / keys.length * 100) : 100,
    missing,
    fallback
  };
}
export function getLanguages() {
  return Object.entries(dictionaries).map(([fileCode, locale]) => ({
    code: fileCode,
    localeCode: locale.locale_code || localeTags[fileCode] || fileCode,
    name: locale.locale_language || languageNames[fileCode] || fileCode,
    nativeName: locale.locale_native_name || locale.locale_language || languageNames[fileCode] || fileCode
  }));
}
export function initI18n(language = 'en') {
  setLanguage(language);
  const devMenu = document.querySelector('#developer-menu');
  if (devMenu && !devMenu.querySelector('#locale-test-value')) {
    const test = document.createElement('p');
    test.id = 'locale-test-value';
    test.className = 'about-description';
    test.textContent = t('test');
    devMenu.append(test);
  }
  if (!nativeDialogsPatched) {
    const nativeAlert = window.alert.bind(window);
    const nativeConfirm = window.confirm.bind(window);
    const nativePrompt = window.prompt.bind(window);
    window.alert = message => nativeAlert(t(String(message ?? '')));
    window.confirm = message => nativeConfirm(t(String(message ?? '')));
    window.prompt = (message, value = '') => nativePrompt(t(String(message ?? '')), value);
    nativeDialogsPatched = true;
  }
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
