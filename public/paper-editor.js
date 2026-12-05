(() => {
  'use strict';

  const STORAGE_KEY = 'survey-paper-draft-v2';
  const QUESTION_COUNT = 25;
  const documentRoot = document.documentElement;
  const codeElement = document.getElementById('paper-code');
  const progressCount = document.getElementById('progress-count');
  const progressFill = document.getElementById('progress-fill');
  const progressTrack = document.getElementById('progress-track');
  const saveStatus = document.getElementById('save-status');
  const saveText = document.getElementById('save-text');
  const genderOptions = document.getElementById('gender-options');
  const questions = Array.from(document.querySelectorAll('.question[data-question]'));
  const sections = Array.from(document.querySelectorAll('.paper-section[data-section]'));
  const navLinks = Array.from(document.querySelectorAll('.section-nav a'));
  const printAnswers = new Map();
  const storageAvailable = (() => {
    try {
      const key = `${STORAGE_KEY}-test`;
      localStorage.setItem(key, '1');
      localStorage.removeItem(key);
      return true;
    } catch (_) {
      return false;
    }
  })();

  function t(key, vars = {}) {
    let value = I18n.t(key);
    for (const [name, replacement] of Object.entries(vars)) {
      value = value.replaceAll(`{${name}}`, String(replacement));
    }
    return value;
  }

  function randomSuffix(length) {
    if (globalThis.crypto?.getRandomValues) {
      const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
      const limit = 256 - (256 % alphabet.length);
      const bytes = new Uint8Array(length * 2);
      let result = '';
      while (result.length < length) {
        crypto.getRandomValues(bytes);
        for (const byte of bytes) {
          if (byte < limit) result += alphabet[byte % alphabet.length];
          if (result.length === length) break;
        }
      }
      return result;
    }
    const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
    return Array.from({ length }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
  }

  function makeCode() {
    const now = new Date();
    const date = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('');
    return `P-${date}-${randomSuffix(10)}`;
  }

  let surveyCode = '';
  try {
    surveyCode = sessionStorage.getItem('survey-paper-code') || '';
  } catch (_) {}
  if (codeElement) codeElement.textContent = surveyCode;

  function printAnswerFor(el) {
    if (!printAnswers.has(el)) {
      const answer = document.createElement('span');
      answer.className = 'print-only print-open-answer';
      el.closest('.question').querySelector('.text-answer')?.appendChild(answer);
      printAnswers.set(el, answer);
    }
    return printAnswers.get(el);
  }

  questions.forEach(question => {
    const textarea = question.querySelector('textarea');
    if (textarea) printAnswerFor(textarea);
    const otherInput = question.querySelector('.other-input');
    if (otherInput) {
      const answer = question.querySelector('.print-other-text');
      if (answer) printAnswers.set(otherInput, answer);
    }
    const genderText = question.querySelector('input[name="gender_identity_self_describe"]');
    if (genderText) {
      const answer = document.createElement('span');
      answer.className = 'print-only print-other-text';
      question.querySelector('.other-fields .inline-field')?.appendChild(answer);
      printAnswers.set(genderText, answer);
    }
  });

  function allControls() {
    return Array.from(document.querySelectorAll('.question input[type="radio"], .question input[type="checkbox"]'));
  }

  function allTextInputs() {
    return Array.from(document.querySelectorAll('.question input[type="text"], .question textarea'));
  }

  function loadDraft() {
    if (!storageAvailable) return null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const draft = JSON.parse(raw);
      return draft && typeof draft === 'object' && draft.answers && typeof draft.answers === 'object' ? draft : null;
    } catch (_) {
      return null;
    }
  }

  const CODE_PATTERN = /^P-\d{8}-[0-9A-HJKMNP-TV-Z]{10}$/;
  const savedDraft = loadDraft();
  const savedCode = typeof savedDraft?.code === 'string' ? savedDraft.code : '';
  if (!CODE_PATTERN.test(surveyCode)) surveyCode = CODE_PATTERN.test(savedCode) ? savedCode : makeCode();
  try { sessionStorage.setItem('survey-paper-code', surveyCode); } catch (_) {}
  if (codeElement) codeElement.textContent = surveyCode;

  function normalizeGender(value) {
    const options = I18n.raw('gender_options');
    return Array.isArray(options) && options.some(option => option.value === value);
  }

  function applyDraft(draft) {
    if (!draft) return;
    const answers = draft.answers;
    if (answers.q7 && !normalizeGender(answers.q7) && answers.q7 !== 'other') delete answers.q7;
    for (const el of allControls()) {
      if (el.type === 'radio' && answers[el.name] === el.value) el.checked = true;
      if (el.type === 'checkbox' && Array.isArray(answers[el.name]) && answers[el.name].includes(el.value)) el.checked = true;
    }
    for (const el of allTextInputs()) {
      const value = answers[el.dataset.otherFor ? `${el.dataset.otherFor}_other` : el.name];
      if (typeof value === 'string') el.value = value.slice(0, el.maxLength > 0 ? el.maxLength : 200);
    }
    for (const el of allControls()) {
      if (el.type === 'radio' && el.value === 'other') {
        const text = el.closest('.question')?.querySelector('.other-input');
        el.checked = Boolean(text?.value.trim());
      }
    }
  }

  function collectDraft() {
    const answers = {};
    for (const el of allControls()) {
      if (el.type === 'radio' && el.checked) answers[el.name] = el.value;
      if (el.type === 'checkbox' && el.checked) {
        if (!Array.isArray(answers[el.name])) answers[el.name] = [];
        answers[el.name].push(el.value);
      }
    }
    for (const el of allTextInputs()) {
      const key = el.dataset.otherFor ? `${el.dataset.otherFor}_other` : el.name;
      if (el.value.trim()) answers[key] = el.value;
    }
    return { version: 1, code: surveyCode, language: I18n.lang, updatedAt: new Date().toISOString(), answers };
  }

  let saveTimer = null;
  let lastSavedAt = '';
  function saveDraft(immediate = false) {
    const performSave = () => {
      saveTimer = null;
      try {
        const draft = collectDraft();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
        lastSavedAt = draft.updatedAt;
        saveStatus.classList.remove('is-error');
        saveText.textContent = t('ui.paper.editor.autosave');
      } catch (_) {
        saveStatus.classList.add('is-error');
        saveText.textContent = t('ui.paper.editor.not_saved');
      }
    };
    if (!storageAvailable) {
      saveStatus.classList.add('is-error');
      saveText.textContent = t('ui.paper.editor.not_saved');
      return;
    }
    saveText.textContent = t('ui.paper.editor.autosave');
    if (immediate) performSave();
    else {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(performSave, 250);
    }
  }

  function questionAnswered(question) {
    const inputs = Array.from(question.querySelectorAll('input[type="radio"], input[type="checkbox"]'));
    const textarea = question.querySelector('textarea');
    const otherInput = question.querySelector('.other-input');
    const genderText = question.querySelector('input[name="gender_identity_self_describe"]');
    const selected = inputs.find(el => el.checked);
    if (selected && selected.value !== 'other') return true;
    if (otherInput && otherInput.value.trim()) return true;
    if (genderText && genderText.value.trim()) return true;
    if (textarea && textarea.value.trim()) return true;
    return inputs.some(el => el.checked);
  }

  function updateProgress() {
    const done = questions.filter(questionAnswered).length;
    if (progressCount) progressCount.textContent = t('ui.paper.editor.answered', { done });
    if (progressFill) progressFill.style.width = `${(done / QUESTION_COUNT) * 100}%`;
    if (progressTrack) progressTrack.setAttribute('aria-valuenow', String(done));
  }

  function syncPrintAnswers() {
    for (const [el, answer] of printAnswers) {
      answer.textContent = el.value;
    }
  }

  function mobileNav() {
    return window.matchMedia('(max-width:780px)').matches ? document.querySelector('.mobile-section-nav') : null;
  }

  function updateSectionNav() {
    if (!sections.length) return;
    const nav = mobileNav();
    const probe = nav ? nav.getBoundingClientRect().bottom + 24 : 160;
    let current = sections[0];
    for (const section of sections) {
      if (section.getBoundingClientRect().top <= probe) current = section;
    }
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) current = sections.at(-1);
    for (const link of navLinks) {
      const isActive = link.getAttribute('href') === `#${current.id}`;
      link.classList.toggle('active', isActive);
      if (isActive) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    const activeLink = nav?.querySelector(`a[href="#${current.id}"]`);
    if (nav && activeLink) {
      const strip = activeLink.closest('.section-nav');
      const linkBox = activeLink.getBoundingClientRect();
      const stripBox = strip.getBoundingClientRect();
      if (linkBox.left < stripBox.left || linkBox.right > stripBox.right) {
        strip.scrollTo({ left: strip.scrollLeft + linkBox.left - stripBox.left - (stripBox.width - linkBox.width) / 2, behavior: 'smooth' });
      }
    }
  }

  function scrollToSection(event) {
    const link = event.target.closest('.section-nav a');
    if (!link) return;
    const target = document.querySelector(link.getAttribute('href'));
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    history.replaceState(history.state, '', link.getAttribute('href'));
  }

  document.addEventListener('click', event => {
    if (event.target.closest('.section-nav a')) scrollToSection(event);
  });

  let navFrame = 0;
  window.addEventListener('scroll', () => {
    if (navFrame) return;
    navFrame = requestAnimationFrame(() => {
      navFrame = 0;
      updateSectionNav();
    });
  }, { passive: true });
  window.addEventListener('resize', updateSectionNav);

  function renderGenderOptions(preserveSelection = true) {
    if (!genderOptions) return;
    const options = I18n.raw('gender_options') || [];
    const selected = preserveSelection ? genderOptions.querySelector('input:checked')?.value || '' : '';
    const fragment = document.createDocumentFragment();
    for (const option of options) {
      const label = document.createElement('label');
      label.className = 'option';
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'q7';
      input.value = option.value;
      input.checked = selected === option.value;
      const text = document.createElement('span');
      text.className = 'option-text';
      text.textContent = option.label;
      label.append(input, text);
      fragment.appendChild(label);
    }
    const other = document.createElement('label');
    other.className = 'option has-text';
    const otherInput = document.createElement('input');
    otherInput.type = 'radio';
    otherInput.name = 'q7';
    otherInput.value = 'other';
    otherInput.checked = selected === 'other';
    const text = document.createElement('span');
    text.className = 'option-text';
    text.textContent = t('ui.paper.editor.other_gender');
    other.append(otherInput, text);
    fragment.appendChild(other);
    genderOptions.replaceChildren(fragment);
  }

  function applyLanguage() {
    I18n.applyDOM();
    document.querySelectorAll('[data-placeholder]').forEach(el => {
      el.setAttribute('placeholder', t(el.dataset.placeholder));
    });
    saveText.textContent = storageAvailable ? t('ui.paper.editor.autosave') : t('ui.paper.editor.not_saved');
    updateProgress();
    updateSectionNav();
    syncPrintAnswers();
  }

  function onDraftChange(event) {
    if (event?.target.matches('.other-input')) {
      const question = event.target.closest('.question');
      const radio = question?.querySelector('input[type="radio"][value="other"]');
      if (radio && event.target.value.trim()) radio.checked = true;
    }
    const textarea = event?.target.closest('.question')?.querySelector('textarea');
    if (textarea) {
      const count = textarea.closest('.question').querySelector('.char-count');
      if (count) count.textContent = `${textarea.value.length} / ${textarea.maxLength}`;
    }
    syncPrintAnswers();
    updateProgress();
    saveDraft();
  }

  document.addEventListener('input', onDraftChange);
  document.addEventListener('change', onDraftChange);

  window.addEventListener('i18n:changed', () => {
    renderGenderOptions(true);
    applyLanguage();
    updateSectionNav();
    saveDraft(true);
  });

  window.addEventListener('beforeprint', syncPrintAnswers);
  window.addEventListener('pagehide', () => saveDraft(true));

  globalThis.clearDraft = function clearDraft() {
    if (!window.confirm(t('ui.paper.editor.clear_confirm'))) return false;
    for (const el of controls) el.checked = false;
    for (const el of textInputs) el.value = '';
    for (const question of questions) {
      const count = question.querySelector('.char-count');
      if (count) count.textContent = `0 / ${question.querySelector('textarea')?.maxLength || 200}`;
    }
    try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
    syncPrintAnswers();
    updateProgress();
    saveStatus.classList.toggle('is-error', !storageAvailable);
    saveText.textContent = storageAvailable ? t('ui.paper.editor.autosave') : t('ui.paper.editor.not_saved');
    return true;
  };

  globalThis.copyCode = function copyCode() {
    const text = surveyCode;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => window.alert(`${t('ui.paper.copied')}${text}`)).catch(() => window.alert(text));
    } else {
      window.alert(text);
    }
  };

  questions.forEach(question => {
    if (!question.querySelector('textarea')) {
      const additions = document.createElement('div');
      additions.className = 'print-additions';
      additions.setAttribute('aria-hidden', 'true');
      additions.appendChild(document.createElement('span'));
      question.appendChild(additions);
    }
  });

  async function init() {
    const detected = I18n.detect();
    await I18n.load(detected);
    renderGenderOptions(false);
    applyLanguage();
    applyDraft(savedDraft);
    syncPrintAnswers();
    updateProgress();
    updateSectionNav();
    saveDraft(true);
    I18n.bindLanguageSelector(document.getElementById('lang-select'));
    if (sections.some(section => `#${section.id}` === location.hash)) {
      const target = document.querySelector(location.hash);
      const started = performance.now();
      let stableFrames = 0;
      const align = () => {
        const nav = mobileNav();
        const offset = nav ? nav.getBoundingClientRect().bottom + 10 : 84;
        const top = target.getBoundingClientRect().top + scrollY - offset;
        const before = scrollY;
        window.scrollTo({ top });
        stableFrames = Math.abs(scrollY - before) < 1 && Math.abs(target.getBoundingClientRect().top - offset) < 2 ? stableFrames + 1 : 0;
        updateSectionNav();
        if (stableFrames < 3 && performance.now() - started < 1200) requestAnimationFrame(align);
      };
      requestAnimationFrame(align);
    }
  }

  init().catch(error => {
    console.error('Paper workbench initialization failed:', error);
    saveStatus.classList.add('is-error');
    saveText.textContent = t('ui.paper.editor.not_saved');
  });
})();
