/**
 * UI language selection and translation lookup.
 *
 * The current language is a live binding: importers read the latest value,
 * while only this module reassigns it. App-specific reactions (for example
 * syncing the choice into encrypted settings) are supplied by the entry
 * point through `i18nHooks`, so this module has no dependency on app state.
 */
import { SUPPORTED_LANGUAGES, translations } from './translations.js';

export { SUPPORTED_LANGUAGES, translations };

export const i18nHooks = {
    /** Called after `changeLanguage` updates the document. */
    onLanguageChanged: () => {},
};

// Current language (default to English, will be updated on init)
export let currentLanguage = 'en';

// Get translation for a key
export function t(key, params = {}) {
    let text = translations[currentLanguage]?.[key] || translations.en[key] || key;
    Object.keys(params).forEach(param => {
        text = text.replace(new RegExp(`\\{${param}\\}`, 'g'), params[param]);
    });
    return text;
}

// Detect browser language and return best match
export function detectBrowserLanguage() {
    const browserLang = navigator.language || navigator.userLanguage || 'en';
    const langCode = browserLang.split('-')[0].toLowerCase();
    return SUPPORTED_LANGUAGES[langCode] ? langCode : 'en';
}

// Initialize language from storage or browser
export function initializeLanguage() {
    const savedLang = localStorage.getItem('plebsLanguage');
    if (savedLang && SUPPORTED_LANGUAGES[savedLang]) {
        currentLanguage = savedLang;
    } else {
        currentLanguage = detectBrowserLanguage();
        localStorage.setItem('plebsLanguage', currentLanguage);
    }
    document.documentElement.setAttribute('lang', currentLanguage);
    document.documentElement.setAttribute('dir', currentLanguage === 'ar' ? 'rtl' : 'ltr');
}

// Change language and update UI
export function changeLanguage(langCode) {
    if (!SUPPORTED_LANGUAGES[langCode]) return;
    currentLanguage = langCode;
    localStorage.setItem('plebsLanguage', langCode);
    document.documentElement.setAttribute('lang', langCode);
    document.documentElement.setAttribute('dir', langCode === 'ar' ? 'rtl' : 'ltr');
    i18nHooks.onLanguageChanged(langCode);
    applyTranslations();
    const langSelect = document.getElementById('languageSelect');
    if (langSelect) langSelect.value = langCode;
}

// Apply translations to all elements with data-i18n attribute
export function applyTranslations() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        el.textContent = t(key);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.getAttribute('data-i18n-placeholder');
        el.placeholder = t(key);
    });
    document.querySelectorAll('[data-i18n-title]').forEach(el => {
        const key = el.getAttribute('data-i18n-title');
        el.title = t(key);
    });
    document.querySelectorAll('[data-i18n-html]').forEach(el => {
        const key = el.getAttribute('data-i18n-html');
        el.innerHTML = t(key);
    });
    document.querySelectorAll('[data-i18n-aria-label]').forEach(el => {
        const key = el.getAttribute('data-i18n-aria-label');
        el.setAttribute('aria-label', t(key));
    });
}

