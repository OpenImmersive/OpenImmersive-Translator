/**
 * @jest-environment jsdom
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

async function loadPopup(stored = {}, status = {}) {
  const html = fs.readFileSync(path.join(ROOT, 'popup.html'), 'utf8');
  document.body.innerHTML = html.match(/<body[^>]*>([\s\S]*)<\/body>/)[1].replace(/<script[\s\S]*?<\/script>/g, '');
  const storage = { ...stored };
  global.chrome = {
    i18n: require('./i18n-stub').i18n,
    runtime: { openOptionsPage: jest.fn(), sendMessage: jest.fn().mockResolvedValue({ success: true }) },
    tabs: {
      query: jest.fn(async () => [{ id: 1, url: 'https://example.com/' }]),
      sendMessage: jest.fn(async () => status),
    },
    storage: {
      local: {
        get: (keys, cb) => cb(Object.fromEntries(keys.filter(k => k in storage).map(k => [k, storage[k]]))),
        set: (items, cb) => { Object.assign(storage, items); cb && cb(); },
      },
    },
  };
  global.YLI18n = require('../i18n.js');
  global.YLLangs = require('../languages.js');
  window.close = jest.fn();
  // popup.js declares top-level consts; indirect eval would clash between tests.
  new Function(fs.readFileSync(path.join(ROOT, 'popup.js'), 'utf8'))();
  await new Promise(r => setTimeout(r, 0));
  return { storage, sel: document.getElementById('selLang') };
}

afterEach(() => { jest.resetModules(); delete global.chrome; });

describe('popup language picker', () => {
  test('ends with an entry naming the full language count', async () => {
    const { sel } = await loadPopup();
    const last = sel.options[sel.options.length - 1];
    expect(last.textContent).toBe(`All ${YLLangs.count} languages…`);
  });

  test('choosing the full-list entry opens settings and keeps the language', async () => {
    const { storage, sel } = await loadPopup({ targetLang: 'ja' });
    sel.value = sel.options[sel.options.length - 1].value;
    sel.dispatchEvent(new Event('change'));
    expect(chrome.runtime.openOptionsPage).toHaveBeenCalled();
    expect(sel.value).toBe('ja');
    expect(storage.targetLang).toBe('ja');
  });

  test('choosing a language still saves it', async () => {
    const { storage, sel } = await loadPopup({ targetLang: 'ja' });
    sel.value = 'fr';
    sel.dispatchEvent(new Event('change'));
    expect(storage.targetLang).toBe('fr');
    expect(chrome.runtime.openOptionsPage).not.toHaveBeenCalled();
  });
});

describe('popup status line', () => {
  test('a failure naming a site URL renders it as a link that opens a tab', async () => {
    const hint = 'Sign up free or log in at https://openimmersive.ai/?login=1 to use the AI tiers';
    await loadPopup();
    chrome.tabs.create = jest.fn();
    chrome.tabs.sendMessage = jest.fn(async () => ({ status: 'done', isTranslated: true, count: 0, error: hint }));
    document.getElementById('btnTranslate').click();
    await new Promise(r => setTimeout(r, 0));
    const a = document.querySelector('#statusText a');
    expect(a).not.toBeNull();
    expect(a.textContent).toBe('https://openimmersive.ai/?login=1');
    expect(document.getElementById('statusText').textContent).toContain(hint);
    a.click();
    expect(chrome.tabs.create).toHaveBeenCalledWith({ url: 'https://openimmersive.ai/?login=1' });
  });

  test('successful translation hides the status line and offers restore', async () => {
    await loadPopup();
    chrome.tabs.sendMessage = jest.fn(async () => ({ status: 'done', isTranslated: true, count: 3 }));
    document.getElementById('btnTranslate').click();
    await new Promise(r => setTimeout(r, 0));
    expect(document.querySelector('#statusText a')).toBeNull();
    expect(document.getElementById('status').hidden).toBe(true);
    expect(document.getElementById('btnTranslate').textContent).toBe('Show original');
  });
});

describe('popup account prompt (the site refused the page)', () => {
  const MSG = 'Log in or sign up free to use Standard and Premium. The free Fast tier needs no account.';
  const shown = (id) => !document.getElementById(id).hidden;

  async function refusedBy(code) {
    const loaded = await loadPopup({ engine: 'oi-standard' });
    if (code !== 'login_required') chrome.runtime.sendMessage.mockResolvedValue({ success: true, available: true, user: { email: 'test@example.org', credits: 0 } });
    chrome.tabs.create = jest.fn();
    chrome.tabs.sendMessage = jest.fn(async () => ({ status: 'done', isTranslated: false, count: 0, error: MSG, code, site: 'https://openimmersive.ai' }));
    document.getElementById('btnTranslate').click();
    await new Promise(r => setTimeout(r, 0));
    return loaded;
  }

  test('signed out: the prompt itself, no "Engine failed:" prefix, with Log in and Use Fast', async () => {
    await refusedBy('login_required');
    expect(document.getElementById('cardTitle').textContent).toBe('Standard and Premium need AI credits');
    expect(shown('acctActions')).toBe(true);
    expect(shown('btnAcctLogin')).toBe(true);
    expect(shown('btnAcctBuy')).toBe(false);
    expect(shown('btnAcctFree')).toBe(true);
    document.getElementById('btnAcctLogin').click();
    await new Promise(r => setTimeout(r, 0));
    expect(chrome.runtime.sendMessage).toHaveBeenCalledWith({ type: 'oiLogin' });
  });

  test('out of credits: Buy credits opens the pricing section', async () => {
    await refusedBy('out_of_credits');
    expect(shown('btnAcctLogin')).toBe(false);
    expect(shown('btnAcctBuy')).toBe(true);
    document.getElementById('btnAcctBuy').click();
    expect(chrome.tabs.create).toHaveBeenCalledWith({ url: 'https://openimmersive.ai/#pricing' });
  });

  test('Use Fast after a login prompt selects Microsoft and enables translation', async () => {
    const { storage } = await refusedBy('login_required');
    chrome.tabs.sendMessage.mockClear();
    document.getElementById('btnAcctFree').click();
    await new Promise(r => setTimeout(r, 0));
    expect(storage.engine).toBe('microsoft');
    expect(chrome.tabs.sendMessage).not.toHaveBeenCalled();
    expect(document.getElementById('btnTranslate').disabled).toBe(false);
    expect(shown('acctActions')).toBe(false);
  });

  test('Use Fast resumes after running out of credits', async () => {
    await refusedBy('out_of_credits');
    chrome.tabs.sendMessage.mockResolvedValue({ status: 'done', count: 4 });
    document.getElementById('btnAcctFree').click();
    await new Promise(r => setTimeout(r, 0));
    expect(chrome.tabs.sendMessage).toHaveBeenCalledWith(1, { type: 'resumeWithFast', targetLang: 'zh-CN', engine: 'microsoft' });
    expect(document.getElementById('btnTranslate').textContent).toBe('Show original');
  });

  test('opening the popup on a page that was already refused shows the prompt', async () => {
    await loadPopup({}, { isTranslated: false, isTranslating: false, translatedCount: 0, error: MSG, code: 'login_required', site: 'https://openimmersive.ai' });
    expect(document.getElementById('cardTitle').textContent).toBe('Standard and Premium need AI credits');
    expect(shown('btnAcctLogin')).toBe(true);
  });

  test('credits running out part-way: the prompt and Buy credits, and the restore button is disabled', async () => {
    await loadPopup({}, { isTranslated: true, isTranslating: false, translatedCount: 4, error: 'out', code: 'out_of_credits', site: 'https://openimmersive.ai' });
    expect(document.getElementById('cardTitle').textContent).toBe("You're out of AI credits");
    expect(document.getElementById('btnTranslate').disabled).toBe(true);
    expect(shown('btnAcctBuy')).toBe(true);
    expect(document.getElementById('btnTranslate').textContent).toBe('Show original');
  });

  test('other failures keep the "Engine failed:" wording and no buttons', async () => {
    await loadPopup();
    chrome.tabs.sendMessage = jest.fn(async () => ({ status: 'done', isTranslated: true, count: 0, error: 'Google: HTTP 429' }));
    document.getElementById('btnTranslate').click();
    await new Promise(r => setTimeout(r, 0));
    expect(document.getElementById('statusText').textContent).toBe('Engine failed: Google: HTTP 429');
    expect(shown('acctActions')).toBe(false);
  });
});

test('custom engine needs its own complete settings before activation', async () => {
  const { storage } = await loadPopup({ engine: 'microsoft', apiKeys: { openai: 'original' } });
  const select = document.getElementById('service');
  async function choose() {
    select.value = 'custom';
    select.dispatchEvent(new Event('change'));
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  await choose();
  expect(storage.engine).toBe('microsoft');
  expect(chrome.runtime.openOptionsPage).toHaveBeenCalledTimes(1);
  storage.customApi = { base: 'https://example.org/v1', model: 'demo', key: 'separate' };
  await choose();
  expect(storage.engine).toBe('custom');
});
