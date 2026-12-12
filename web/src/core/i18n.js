const localeModules = import.meta.glob('../locales/*.json', { eager: true, import: 'default' });
const dictionaries = Object.fromEntries(Object.entries(localeModules).map(([path, value]) => [path.split('/').pop().replace('.json',''), value]));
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
  const names = [];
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
    names.push(name);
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
function dictionary(language = activeLanguage) {'); }
function templateEntries() {
  return Object.keys(dictionary('en')).filter(key => /\\{[a-zA-Z0-9_]+\\}/.test(key)).map(source => {
    const names = [];
    const pieces = source.split(/\\{([a-zA-Z0-9_]+)\\}/g);
    let pattern = '^';
    for (let index = 0; index < pieces.length; index++) {
      if (index % 2 === 0) pattern += escapeRegExp(pieces[index]);
      else { names.push(pieces[index]); pattern += '(.+?)'; }
    }
    return { source, names, regex: new RegExp(pattern + '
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
) };
  });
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
  const translated = locale[key];
  const result = typeof translated === 'string' && translated.trim()
    ? translated
    : (typeof english[key] === 'string' ? english[key] : key);
  return interpolate(result, values);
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
