/**
 * Lightweight i18n engine — zero dependencies
 */
class I18nEngine {
  constructor() {
    this.dict = {};
    this.lang = 'zh-CN';
    this.loaded = false;
    this.cache = new Map();
    this.requestId = 0;
  }

  async load(lang) {
    const requestId = ++this.requestId;
    const fetchLocale = async code => {
      if (this.cache.has(code)) return this.cache.get(code);
      const res = await fetch(`./locales/${code}.json`);
      if (!res.ok) throw new Error('Locale not found: ' + code);
      const data = await res.json();
      this.cache.set(code, data);
      return data;
    };
    let actual = lang;
    let data;
    try {
      data = await fetchLocale(lang);
    } catch (e) {
      console.error('[i18n] Failed to load locale:', lang, e);
      if (this.loaded || lang === 'zh-CN') return false;
      try {
        actual = 'zh-CN';
        data = await fetchLocale(actual);
      } catch (fallbackError) {
        console.error('[i18n] Failed to load fallback locale:', fallbackError);
        return false;
      }
    }
    if (requestId !== this.requestId) return false;
    this.dict = data;
    this.lang = actual;
    this.loaded = true;
    document.documentElement.lang = actual;
    return true;
  }

  detect() {
    const urlParams = new URLSearchParams(location.search);
    const urlLang = this.normalizeLang(urlParams.get('lang') || '');
    if (urlLang && this.isSupported(urlLang)) return urlLang;
    let parentLang;
    try { parentLang = window.parent?.location?.search; } catch (_) {}
    if (parentLang) {
      const inherited = this.normalizeLang(new URLSearchParams(parentLang).get('lang') || '');
      if (inherited && this.isSupported(inherited)) return inherited;
    }
    let saved;
    try { saved = localStorage.getItem('survey-lang'); } catch (_) {}
    let openerLang;
    try { openerLang = window.opener?.location?.search; } catch (_) {}
    if (openerLang) {
      const inherited = this.normalizeLang(new URLSearchParams(openerLang).get('lang') || '');
      if (inherited && this.isSupported(inherited)) return inherited;
    }
    let referrerLang;
    try { referrerLang = new URL(document.referrer).search; } catch (_) {}
    if (referrerLang) {
      const inherited = this.normalizeLang(new URLSearchParams(referrerLang).get('lang') || '');
      if (inherited && this.isSupported(inherited)) return inherited;
    }
    saved = this.normalizeLang(saved || '');
    if (saved && this.isSupported(saved)) return saved;
    // Chinese is the primary audience language; visitors can still switch explicitly.
    return 'zh-CN';
  }

  normalizeLang(raw) {
    const map = {
      'zh': 'zh-CN', 'zh-cn': 'zh-CN', 'zh-tw': 'zh-TW',
      'zh-hk': 'zh-HK', 'zh-hant': 'zh-TW',
      'en': 'en', 'en-us': 'en', 'en-gb': 'en',
      'ja': 'ja', 'jp': 'ja', 'ko': 'ko', 'kr': 'ko'
    };
    const lower = raw.toLowerCase();
    if (map[lower]) return map[lower];
    if (lower.startsWith('zh-hant-')) return 'zh-TW';
    if (lower.startsWith('zh-hans-')) return 'zh-CN';
    return map[lower.split('-')[0]] || raw;
  }

  isSupported(lang) {
    return ['zh-CN', 'zh-TW', 'zh-HK', 'en', 'ja', 'ko'].includes(lang);
  }

  async setLang(lang) {
    if (!this.isSupported(lang)) return;
    if (!await this.load(lang)) return false;
    try { localStorage.setItem('survey-lang', this.lang); } catch (_) {}
    const url = new URL(location.href);
    if (url.searchParams.has('lang')) {
      url.searchParams.set('lang', this.lang);
      history.replaceState(history.state, '', url);
    }
    this.applyDOM();
    this.renderAllDynamic();
    window.dispatchEvent(new CustomEvent('i18n:changed', { detail: { lang: this.lang } }));
    return true;
  }

  bindLanguageSelector(select) {
    if (!select) return;
    select.value = this.lang;
    let change = 0;
    select.addEventListener('change', async () => {
      const current = ++change;
      await this.setLang(select.value);
      if (current === change) select.value = this.lang;
    });
  }

  t(key, vars = {}) {
    if (!this.loaded) return key;
    const val = this.raw(key);
    if (typeof val !== 'string') return key;
    return val.replace(/\{(\w+)\}/g, (_, k) => vars[k] !== undefined ? vars[k] : `{${k}}`);
  }

  raw(key) {
    let val = this.dict;
    const parts = key.split('.');
    for (let i = 0; i < parts.length; i++) {
      if (!val || typeof val !== 'object') return undefined;
      const rest = parts.slice(i).join('.');
      if (Object.prototype.hasOwnProperty.call(val, rest)) return val[rest];
      if (!Object.prototype.hasOwnProperty.call(val, parts[i])) return undefined;
      val = val[parts[i]];
    }
    return val;
  }

  applyDOM(root = document) {
    if (!this.loaded) return;
    // Handle elements with data-i18n-placeholder (placeholder only, no text content)
    root.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      const text = this.t(key);
      if (text !== key) el.setAttribute('placeholder', text);
    });
    root.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      const vars = {};
      for (const attr of el.attributes) {
        if (attr.name.startsWith('data-i18n-')) {
          vars[attr.name.slice(10)] = attr.value;
        }
      }
      const text = this.t(key, vars);
      if (text === key) return;
      if (el.id === 'gender-display' && document.getElementById('gender-value')?.value) return;
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
        if (el.getAttribute('placeholder') !== null || el.hasAttribute('data-i18n-placeholder')) {
          el.setAttribute('placeholder', text);
        } else {
          el.value = text;
        }
      } else {
        el.textContent = text;
      }
    });
  }

  // Render <option> elements for a select field
  renderOptions(fieldName, selectEl, includeEmpty = true) {
    if (!this.loaded || !selectEl) return;
    const avail = this.raw(`available_options.${fieldName}`);
    const allOpts = this.raw('options');
    const emptyLabel = this.t('ui.common.select_placeholder');
    let html = '';
    if (includeEmpty) html += `<option value="">${emptyLabel}</option>`;
    const keys = avail || Object.keys(allOpts || {});
    for (const k of keys) {
      if (allOpts && k in allOpts) html += `<option value="${k}">${allOpts[k]}</option>`;
    }
    const previous = selectEl.value;
    selectEl.innerHTML = html;
    if (Array.from(selectEl.options).some(option => option.value === previous)) selectEl.value = previous;
  }

  // Render checkbox/radio group
  renderCheckboxGroup(fieldName, containerEl, inputType = 'checkbox', inputName = fieldName) {
    if (!this.loaded || !containerEl) return;
    const avail = this.raw(`available_options.${fieldName}`);
    const allOpts = this.raw('options');
    const keys = avail || Object.keys(allOpts || {});
    let html = '';
    for (const k of keys) {
      if (allOpts && k in allOpts) {
        html += `<label><input type="${inputType}" name="${inputName}" value="${k}" /> ${allOpts[k]}</label>`;
      }
    }
    const checked = new Set(Array.from(containerEl.querySelectorAll('input:checked'), input => input.value));
    containerEl.innerHTML = html;
    containerEl.querySelectorAll('input').forEach(input => { input.checked = checked.has(input.value); });
  }

  getDefault(fieldName) {
    const defs = this.raw('defaults');
    return defs ? defs[fieldName] : undefined;
  }

  renderAllDynamic() {
    document.querySelectorAll('[data-i18n-options]').forEach(el => {
      const field = el.getAttribute('data-i18n-options');
      const includeEmpty = el.getAttribute('data-i18n-empty') !== 'false';
      if (el.tagName === 'SELECT') {
        this.renderOptions(field, el, includeEmpty);
      } else {
        const type = el.getAttribute('data-i18n-input-type') || 'checkbox';
        const name = el.getAttribute('data-i18n-input-name') || field;
        this.renderCheckboxGroup(field, el, type, name);
      }
    });
  }
}

const I18n = new I18nEngine();
