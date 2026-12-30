import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import locale_ar from '../locales/ar.json' with { type: 'json' };
import locale_bn from '../locales/bn.json' with { type: 'json' };
import locale_de from '../locales/de.json' with { type: 'json' };
import locale_en from '../locales/en.json' with { type: 'json' };
import locale_es from '../locales/es.json' with { type: 'json' };
import locale_fil from '../locales/fil.json' with { type: 'json' };
import locale_fr from '../locales/fr.json' with { type: 'json' };
import locale_hi from '../locales/hi.json' with { type: 'json' };
import locale_id from '../locales/id.json' with { type: 'json' };
import locale_it from '../locales/it.json' with { type: 'json' };
import locale_ja from '../locales/ja.json' with { type: 'json' };
import locale_ko from '../locales/ko.json' with { type: 'json' };
import locale_ms from '../locales/ms.json' with { type: 'json' };
import locale_nl from '../locales/nl.json' with { type: 'json' };
import locale_pl from '../locales/pl.json' with { type: 'json' };
import locale_pt_BR from '../locales/pt-BR.json' with { type: 'json' };
import locale_ru from '../locales/ru.json' with { type: 'json' };
import locale_th from '../locales/th.json' with { type: 'json' };
import locale_tr from '../locales/tr.json' with { type: 'json' };
import locale_uk from '../locales/uk.json' with { type: 'json' };
import locale_vi from '../locales/vi.json' with { type: 'json' };
import locale_zh_CN from '../locales/zh-CN.json' with { type: 'json' };
import locale_zh_TW from '../locales/zh-TW.json' with { type: 'json' };

const dictionaries = {
  'ar': locale_ar,
  'bn': locale_bn,
  'de': locale_de,
  'en': locale_en,
  'es': locale_es,
  'fil': locale_fil,
  'fr': locale_fr,
  'hi': locale_hi,
  'id': locale_id,
  'it': locale_it,
  'ja': locale_ja,
  'ko': locale_ko,
  'ms': locale_ms,
  'nl': locale_nl,
  'pl': locale_pl,
  'pt-BR': locale_pt_BR,
  'ru': locale_ru,
  'th': locale_th,
  'tr': locale_tr,
  'uk': locale_uk,
  'vi': locale_vi,
  'zh-CN': locale_zh_CN,
  'zh-TW': locale_zh_TW,
};
const sourceText = new WeakMap();
const renderedText = new WeakMap();
const sourceAttributes = new WeakMap();
const renderedAttributes = new WeakMap();
const localizedElements = new WeakMap();
const META_KEYS = new Set(['locale_code','locale_language','locale_native_name','test']);
const ATTRIBUTES = ['placeholder','aria-label','aria-description','aria-valuetext','title','alt','data-tooltip','data-placeholder'];
const languageNames = {
  en:'English', fil:'Filipino', es:'Spanish', fr:'French', de:'German',
  'pt-BR':'Portuguese (Brazil)', ja:'Japanese', ko:'Korean', 'zh-CN':'Chinese (Simplified)',
  'zh-TW':'Chinese (Traditional)', id:'Indonesian', th:'Thai', vi:'Vietnamese',
  ru:'Russian', ar:'Arabic', hi:'Hindi', tr:'Turkish', it:'Italian',
  nl:'Dutch', pl:'Polish', uk:'Ukrainian', bn:'Bengali', ms:'Malay'
};
const localeTags = { en:'en-US', fil:'fil-PH', es:'es-ES', fr:'fr-FR', de:'de-DE', 'pt-BR':'pt-BR', ja:'ja-JP', ko:'ko-KR', 'zh-CN':'zh-CN', 'zh-TW':'zh-TW', id:'id-ID', th:'th-TH', vi:'vi-VN', ru:'ru-RU', ar:'ar', hi:'hi-IN', tr:'tr-TR', it:'it-IT', nl:'nl-NL', pl:'pl-PL', uk:'uk-UA', bn:'bn-BD', ms:'ms-MY' };
let activeLanguage = 'en';
let reactI18nextInitialized = false;

function syncReactI18next() {
  if (!reactI18nextInitialized) {
    const resources = Object.fromEntries(Object.entries(dictionaries).map(([language, translation]) => [language, { translation }]));
    i18next.use(initReactI18next).init({
      resources,
      lng: activeLanguage,
      fallbackLng: 'en',
      supportedLngs: Object.keys(dictionaries),
      defaultNS: 'translation',
      keySeparator: false,
      nsSeparator: false,
      interpolation: { escapeValue: false },
      returnNull: false,
      returnEmptyString: false,
      initImmediate: false
    });
    reactI18nextInitialized = true;
    return;
  }
  if (i18next.language !== activeLanguage) i18next.changeLanguage(activeLanguage);
}
let observer;
let nativeDialogsPatched = false;

function normalizeSource(value) {
  return String(value ?? '')
    .replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/\u00a0/g, ' ')
    .replace(/[\t\n\r ]+/g, ' ')
    .trim();
}
function matchTemplate(value, source) {
  const pieces = source.split(/\{([a-zA-Z0-9_]+)\}/g);
  const values = {};
  let cursor = 0;
  for (let index = 0; index < pieces.length; index++) {
    if (index % 2 === 0) {
      const literal = pieces[index];
      if (!value.startsWith(literal, cursor)) return null;
      cursor += literal.length;
      continue;
    }
    const name = pieces[index];
    const nextLiteral = pieces[index + 1] || '';
    const end = nextLiteral ? value.indexOf(nextLiteral, cursor) : value.length;
    if (end < cursor) return null;
    values[name] = value.slice(cursor, end);
    cursor = end;
  }
  return cursor === value.length ? values : null;
}
function templateEntries() {
  return Object.keys(dictionary('en')).filter(key => /\{[a-zA-Z0-9_]+\}/.test(key));
}
function dictionary(language = activeLanguage) {
  return dictionaries[language] || dictionaries.en || {};
}
function interpolate(template, values) {
  return String(template).replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key) =>
    Object.hasOwn(values, key) ? String(values[key]) : match
  );
}

/** Translate an authoritative English source string. Use {name}-style placeholders for runtime values. */
export function t(source, values = {}) {
  const key = normalizeSource(source);
  const locale = dictionary();
  const english = dictionary('en');
  let translated = locale[key];
  let templateValues = values;
  if (typeof translated !== 'string') {
    for (const template of templateEntries()) {
      const match = matchTemplate(key, template);
      if (!match) continue;
      translated = locale[template] ?? english[template];
      templateValues = { ...values, ...match };
      break;
    }
  }
  const result = typeof translated === 'string' && translated.trim()
    ? translated
    : (typeof english[key] === 'string' ? english[key] : key);
  return interpolate(result, templateValues);
}

export function setLocalizedText(element, source, values = {}) {
  if (!(element instanceof Element)) return;
  localizedElements.set(element, { source, values });
  element.setAttribute('data-i18n', normalizeSource(source));
  element.textContent = t(source, values);
}

function getOriginalText(node) {
  const current = node.nodeValue;
  return current === renderedText.get(node) ? sourceText.get(node) : current;
}
function translateTextNode(node) {
  if (!node.parentElement || node.parentElement.closest('script,style,code,pre,[data-i18n-skip],[data-i18n]')) return;
  const original = getOriginalText(node);
  if (original == null) return;
  sourceText.set(node, original);
  const leading = original.match(/^\s*/)?.[0] || '';
  const trailing = original.match(/\s*$/)?.[0] || '';
  const key = normalizeSource(original);
  if (!key) return;
  const next = leading + t(key) + trailing;
  renderedText.set(node, next);
  if (node.nodeValue !== next) node.nodeValue = next;
}
function translateElement(element) {
  if (!(element instanceof Element) || element.closest('[data-i18n-skip]')) return;
  const localized = localizedElements.get(element);
  if (localized) {
    const nextText = t(localized.source, localized.values);
    if (element.textContent !== nextText) element.textContent = nextText;
  } else if (element.hasAttribute('data-i18n')) {
    const source = element.getAttribute('data-i18n') || '';
    const nextText = t(source);
    if (element.textContent !== nextText) element.textContent = nextText;
  }
  const attrs = [...ATTRIBUTES];
  if (element instanceof HTMLInputElement && ['button','submit','reset'].includes(element.type)) attrs.push('value');
  let originals = sourceAttributes.get(element);
  let rendered = renderedAttributes.get(element);
  if (!originals) { originals = Object.create(null); sourceAttributes.set(element, originals); }
  if (!rendered) { rendered = Object.create(null); renderedAttributes.set(element, rendered); }
  for (const attr of attrs) {
    if (!element.hasAttribute(attr)) continue;
    const current = element.getAttribute(attr);
    const original = current === rendered[attr] ? originals[attr] : current;
    if (original == null) continue;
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
    const device = (navigator.languages?.[0] || navigator.language || 'en').replaceAll('_','-');
    const exact = Object.keys(dictionaries).find(code =>
      (localeTags[code] || code).toLowerCase() === device.toLowerCase() || code.toLowerCase() === device.toLowerCase()
    );
    const base = device.split('-')[0].toLowerCase();
    return exact || (base === 'zh'
      ? (/(tw|hk|hant)/i.test(device) ? 'zh-TW' : 'zh-CN')
      : dictionaries[base] ? base
      : base === 'pt' && dictionaries['pt-BR'] ? 'pt-BR'
      : 'en');
  }
  if (language === 'en-US') return 'en';
  return dictionaries[language] ? language : 'en';
}
export function setLanguage(language) {
  activeLanguage = resolveLanguage(language);
  syncReactI18next();
  document.documentElement.lang = localeTags[activeLanguage] || activeLanguage;
  document.documentElement.dir = activeLanguage === 'ar' ? 'rtl' : 'ltr';
  translateTree(document);
  return activeLanguage;
}
export function getLanguage() { return activeLanguage; }

/** Coverage counts real translations separately from missing and English-fallback entries. */
export function getLocalizationCoverage(language = activeLanguage) {
  const code = resolveLanguage(language);
  const locale = dictionary(code);
  const english = dictionary('en');
  const keys = Object.keys(english).filter(key => !META_KEYS.has(key));
  const missing = keys.filter(key => typeof locale[key] !== 'string' || !locale[key].trim());
  const fallback = code === 'en' ? [] : keys.filter(key =>
    !missing.includes(key) && normalizeSource(locale[key]) === normalizeSource(english[key])
  );
  const translated = keys.length - missing.length - fallback.length;
  return {
    language: code, translated, total: keys.length,
    percentage: keys.length ? Math.round(translated / keys.length * 100) : 100,
    missing, fallback
  };
}
export function getLanguages() {
  return Object.entries(dictionaries).map(([code, locale]) => ({
    code,
    localeCode: locale.locale_code || localeTags[code] || code,
    name: locale.locale_language || languageNames[code] || code,
    nativeName: locale.locale_native_name || locale.locale_language || languageNames[code] || code
  }));
}
export function initI18n(language = 'en') {
  setLanguage(language);
  // The inline HTML startup guard runs before the game UI is ready. Expose the
  // same translator so failures and recovery controls stay in the chosen locale.
  window.__TC_T = t;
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
  observer?.disconnect();
  observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'characterData') translateTextNode(record.target);
      if (record.type === 'attributes') translateElement(record.target);
      for (const node of record.addedNodes || []) {
        if (node.nodeType === Node.TEXT_NODE) translateTextNode(node);
        else if (node.nodeType === Node.ELEMENT_NODE) translateTree(node);
      }
    }
  });
  observer.observe(document.body, {
    subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: [...ATTRIBUTES, 'value']
  });
}
