'use strict';

const api = typeof browser !== 'undefined' ? browser : chrome;
const t = (k, ...subs) => YLI18n.t(k, subs.length ? subs.map(String) : undefined);

const btnTranslate = document.getElementById('btnTranslate');
const selLang = document.getElementById('selLang');
const swHover = document.getElementById('swHover');
const swAutoSite = document.getElementById('swAutoSite');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const acctActions = document.getElementById('acctActions');

let currentTab = null;
let currentHost = '';
let savedLang = '';
// 下拉末尾那条「全部 N 种语言」：选中它只是去设置页，不是一个语言码。
const ALL_LANGS_OPTION = '__all__';
// popup 只列常用语言；用户在设置页选了冷门语言时把它插进来，否则下拉里看不到自己的选择。
const uiLanguage = api.i18n.getUILanguage();
const chinesePopup = /^zh(?:-|$)/i.test(uiLanguage);
const traditionalNames = /^zh-(?:TW|HK|MO|Hant)/i.test(uiLanguage)
  ? new Intl.DisplayNames([uiLanguage], {type:'language', fallback:'none'}) : null;
function popupLanguageName(row) {
  if (traditionalNames) {
    if (row[0] === 'zh-CN') return '簡體中文';
    if (row[0] === 'zh-TW') return '繁體中文';
    return traditionalNames.of(row[0]) || row[2];
  }
  return chinesePopup ? row[2] : row[1];
}
function fillPopupLanguages(current) {
  const seen = new Set();
  const add = (code) => {
    const row = YLLangs.ALL.find(r => r[0] === code);
    if (!row || seen.has(code)) return;
    seen.add(code);
    const o = document.createElement('option');
    o.value = code;
    o.textContent = popupLanguageName(row);
    selLang.appendChild(o);
  };
  YLLangs.COMMON.forEach(add);
  if (current) add(current);
  // 只露常用的几十种，用户会以为插件只支持这些，所以给全表留一个入口。
  const all = document.createElement('option');
  all.value = ALL_LANGS_OPTION;
  all.textContent = t('popupAllLanguages', YLLangs.count);
  selLang.appendChild(all);
}

let engine = 'microsoft';
const service = document.getElementById('service');
const source = document.getElementById('sourceLang');
const signupButton = document.getElementById('popupSignup');
const offer = document.getElementById('standardOffer');
const tryStandard = document.getElementById('popupTryStandard');
const AI_ENGINES = ['oi-standard', 'oi-premium'];
let accountState = null;
let pageUnavailable = false;
const serviceButton = document.getElementById('serviceButton');
const serviceDialog = document.getElementById('serviceDialog');
const groupTitles = [t('uiFast'),t('uiAI'),t('optEngineKeyGroup')];
const tags = [t('uiFree'),'AI',t('uiKey')];
const colors = ['#00a4ef','#4285f4','#7a8aa0','#2869b7','#5b45d6','#0f2b46','#4d6bfe','#111','#506673'];
function engineIcon(option) {
  const icon = document.createElement('span');
  icon.className = 'engineIcon';
  icon.setAttribute('aria-hidden','true');
  icon.style.backgroundColor = colors[option.index];
  icon.textContent = option.textContent[0];
  return icon;
}
function syncTierPicker() {
  service.value = engine;
  const selected = service.selectedOptions[0];
  if (!selected) return;
  const name = selected.textContent.split(' · ')[0].replace(/ AI$/, '');
  const group = Array.from(service.children).indexOf(selected.parentElement);
  serviceButton.replaceChildren(engineIcon(selected),name + (group === 0 ? ' · Fast' : ''));
  document.getElementById('tierHint').textContent = (group === 1 ? name + ' · ' : '') + groupTitles[group];
  for (const row of document.querySelectorAll('#serviceChoices button')) row.setAttribute('aria-pressed',row.dataset.engine === engine);
}
Array.from(service.children).forEach((group, index) => {
  const choices = document.getElementById('serviceChoices');
  const heading = document.createElement('strong');
  heading.textContent = groupTitles[index];
  choices.append(heading);
  for (const option of group.children) {
    const row = document.createElement('button');
    const label = document.createElement('span');
    const tag = document.createElement('em');
    const [name, description] = option.textContent.split(' · ');
    label.textContent = ({microsoft:'Microsoft Translator',google:'Google Translate'})[option.value] || name.replace(/ AI$/, '');
    if (description || option.value === 'microsoft') {
      const detail = document.createElement('small');
      detail.textContent = t(({microsoft:'uiDefault','oi-standard':'uiContext','oi-premium':'uiProfessional'})[option.value]);
      label.append(detail);
    }
    tag.textContent = tags[index];
    tag.className = 'tag'+index;
    row.dataset.engine = option.value;
    row.append(engineIcon(option), label, tag);
    row.onclick = () => {
      serviceDialog.close();
      service.value = option.value;
      service.dispatchEvent(new Event('change'));
    };
    choices.append(row);
  }
});
serviceButton.onclick = () => serviceDialog.showModal();
document.getElementById('closeServices').onclick = () => serviceDialog.close();
function showSignin() { showAccountPrompt({code:'login_required', error:t('errLoginRequired')}); }
service.addEventListener('change', async () => {
  const choice = service.value;
  if (AI_ENGINES.includes(choice) && !accountState?.user) {
    await refreshPopupAccount(false);
    if (!accountState?.user) { engine = choice; syncTierPicker(); showSignin(); return; }
  }
  if (choice === 'custom') {
    const {customApi} = await getStorage(['customApi']);
    if (!customApi?.key || !customApi.model || !customApi.base) {
      syncTierPicker();
      api.runtime.openOptionsPage();
      return;
    }
  }
  if (['deepl','deepseek','openai'].includes(choice)) {
    const {apiKeys} = await getStorage(['apiKeys']);
    if (!apiKeys?.[choice]) { syncTierPicker(); api.runtime.openOptionsPage(); return; }
  }
  engine = choice;
  syncTierPicker();
  await setStorage({engine});
  offer.hidden = true;
  clearAccountCard();
});
source.addEventListener('change', () => setStorage({sourceLang:source.value}));
for (const radio of document.querySelectorAll('[name="mode"]')) {
  radio.addEventListener('change', () => setStorage({displayMode:radio.value}));
}
document.getElementById('keepFast').addEventListener('click', async () => {
  await setStorage({popupLoginPending:false, standardOfferSeen:true});
  offer.hidden = true;
});
document.getElementById('promoLogin').onclick = () => signupButton.click();
signupButton.addEventListener('click', async event => {
  event.preventDefault();
  await setStorage({ popupLoginPending: true });
  await api.runtime.sendMessage({ type: 'oiLogin' });
  window.close();
});
tryStandard.addEventListener('click', async () => {
  if (!currentTab || btnTranslate.disabled) return;
  engine = 'oi-standard';
  await setStorage({ engine, popupLoginPending: false, standardOfferSeen: true });
  syncTierPicker();
  offer.hidden = true;
  await api.tabs.sendMessage(currentTab.id, { type: 'removeTranslations' }).catch(() => {});
  btnTranslate.click();
});
async function refreshPopupAccount(pendingLogin) {
  const result = await api.runtime.sendMessage({ type: 'oiAuthStatus' }).catch(() => null);
  accountState = result?.success && result.available ? result : null;
  const account = document.getElementById('popupAccount');
  account.hidden = !accountState?.user;
  const user = accountState?.user;
  signupButton.hidden = !!user;
  document.getElementById('signupPromo').hidden = !!user || !acctActions.hidden || !(accountState?.signupBonusCredits > 0);
  if (acctActions.dataset.code === 'login_required') {
    if (user) clearAccountCard();
    else document.getElementById('cardBody').textContent = YLI18n.signupText(accountState?.signupBonusCredits).replace(/^🎉\s*/, '');
  }
  document.getElementById('promoText').textContent = YLI18n.signupText(accountState?.signupBonusCredits);
  if (!user) return;
  const [local,domain] = (user.email || '').split('@');
  const avatar = document.getElementById('avatar');
  avatar.textContent = local.slice(0,1).toUpperCase() || '•';
  avatar.title = domain ? local.slice(0,1) + '•••@' + domain : 'Account';
  document.getElementById('credits').textContent = t('popupAccountCredits', user.credits);
  account.hidden = false;
  document.getElementById('offerTitle').textContent = t('popupTryStandard', user.credits);
  if (pendingLogin && !btnTranslate.disabled && acctActions.hidden) offer.hidden = false;

}

// ===== 初始化 =====

async function init() {
  const data = await getStorage(['targetLang', 'engine', 'hoverTranslate', 'autoTranslateSites', 'sourceLang','displayMode','standardOfferSeen','popupLoginPending']);
  fillPopupLanguages(data.targetLang);
  selLang.value = data.targetLang || 'zh-CN';
  savedLang = selLang.value;
  engine = data.engine || 'microsoft';
  source.add(new Option('Auto', 'auto'));
  for (const row of YLLangs.ALL) source.add(new Option(popupLanguageName(row), row[0]));
  source.value = data.sourceLang || 'auto';
  for (const radio of document.querySelectorAll('[name="mode"]')) radio.checked = radio.value === (data.displayMode || 'bilingual');
  syncTierPicker();
  swHover.checked = data.hoverTranslate !== false; // 默认开

  const [tab] = await api.tabs.query({ active: true, currentWindow: true });
  currentTab = tab;
  try { currentHost = tab && tab.url ? new URL(tab.url).hostname : ''; } catch { currentHost = ''; }
  const sites = Array.isArray(data.autoTranslateSites) ? data.autoTranslateSites : [];
  swAutoSite.checked = !!currentHost && sites.includes(currentHost);
  swAutoSite.disabled = !currentHost;

  try {
    const resp = await api.tabs.sendMessage(tab.id, { type: 'getStatus' });
    if (resp?.detectedLang) {
      const code = resp.detectedLang.toLowerCase();
      const row = YLLangs.ALL.find(r => r[0].toLowerCase() === code) || YLLangs.ALL.find(r => r[0] === code.split('-')[0]);
      if (row) {
        const name = popupLanguageName(row);
        source.options[0].textContent = chinesePopup ? `Auto（${name}）` : `Auto (${name})`;
      }
    }
    updateUI(resp);
  } catch {
    pageUnavailable = true;
    setStatus('dot-off', t('popupUnsupportedPage'));
    btnTranslate.disabled = true;
  }
  void refreshPopupAccount(!data.standardOfferSeen).catch(() => {});
}

// ===== 翻译按钮 =====

btnTranslate.addEventListener('click', async () => {
  if (!currentTab) return;
  if (AI_ENGINES.includes(engine) && !btnTranslate.classList.contains('active')) {
    await refreshPopupAccount(false).catch(() => {});
    if (!accountState?.user) { showSignin(); return; }
  }
  const targetLang = selLang.value;
  await setStorage({ targetLang });

  btnTranslate.disabled = true;
  setStatus('dot-loading', t('popupTranslating'));
  try {
    const resp = await api.tabs.sendMessage(currentTab.id, { type: 'translatePage', targetLang, engine });
    updateUI(resp);
  } catch (err) {
    setStatus('dot-off', t('popupTranslateFailed') + err.message);
  } finally {
    btnTranslate.disabled = pageUnavailable || !acctActions.hidden;
  }
});

// ===== 设置变更自动保存 =====

selLang.addEventListener('change', () => {
  if (selLang.value === ALL_LANGS_OPTION) {
    selLang.value = savedLang;
    api.runtime.openOptionsPage();
    window.close();
    return;
  }
  savedLang = selLang.value;
  setStorage({ targetLang: selLang.value });
});
swHover.addEventListener('change', () => setStorage({ hoverTranslate: swHover.checked }));

// 总是翻译此网站：增删当前 host；勾选后立即翻译当前页
swAutoSite.addEventListener('change', async () => {
  if (!currentHost) return;
  const { autoTranslateSites } = await getStorage(['autoTranslateSites']);
  const sites = new Set(Array.isArray(autoTranslateSites) ? autoTranslateSites : []);
  if (swAutoSite.checked) {
    if (AI_ENGINES.includes(engine) && !accountState?.user) {
      swAutoSite.checked = false;
      showSignin();
      return;
    }
    sites.add(currentHost);
    if (currentTab) api.tabs.sendMessage(currentTab.id, { type: 'translatePage', targetLang: selLang.value, engine }).catch(() => {});
  } else {
    sites.delete(currentHost);
  }
  await setStorage({ autoTranslateSites: [...sites] });
});

// ===== 更多设置 =====

document.getElementById('btnOptions').addEventListener('click', (e) => {
  e.preventDefault();
  api.runtime.openOptionsPage();
  window.close();
});

// ===== PDF 翻译：跳网站（保留排版 / 学术论文模式）=====

document.getElementById('btnPdf').addEventListener('click', (e) => {
  e.preventDefault();
  api.tabs.create({ url: 'https://openimmersive.ai/pdf?utm_source=extension' });
  window.close();
});

// ===== UI 更新 =====

// The site's AI tiers refused the page (signed out, out of credits): the page
// stopped translating, and the status line carries the site's prompt itself —
// no "Engine failed:" prefix — with the buttons that act on it.
const ACCOUNT_CODES = ['login_required', 'out_of_credits', 'usage_cap', 'quota_exceeded'];
const OI_SITE = 'https://openimmersive.ai';

function showAccountPrompt(resp) {
  setStatus('dot-off', '');
  offer.hidden = true;
  const code = resp.code;
  acctActions.hidden = false;
  acctActions.dataset.code = code;
  btnTranslate.disabled = true;
  document.getElementById('signupPromo').hidden = true;
  const login = document.getElementById('btnAcctLogin');
  const buy = document.getElementById('btnAcctBuy');
  login.hidden = code !== 'login_required';
  buy.hidden = !['out_of_credits','quota_exceeded'].includes(code);
  buy.textContent = t(code === 'quota_exceeded' ? 'acctFastPlus' : 'acctBuyCredits');
  document.getElementById('cardTitle').textContent = code === 'quota_exceeded' ? resp.error : t(({login_required:'cardLogin',out_of_credits:'cardEmpty',usage_cap:'cardLimit'})[code]);
  document.getElementById('cardBody').textContent = code === 'login_required' ? YLI18n.signupText(accountState?.signupBonusCredits).replace(/^🎉\s*/, '') : code === 'out_of_credits' ? t('cardBuyBody') : '';
  login.onclick = () => signupButton.click();
  buy.onclick = () => { api.tabs.create({url:(resp.site || OI_SITE) + '/#pricing'}); window.close(); };
  const done = resp.count || resp.translatedCount || 0;
  btnTranslate.textContent = t(done ? 'popupRestore' : 'popupTranslatePage');
  btnTranslate.classList.toggle('active', !!done);
}

function clearAccountCard() {
  if (acctActions.hidden) return;
  acctActions.hidden = true;
  delete acctActions.dataset.code;
  btnTranslate.disabled = pageUnavailable;
  document.getElementById('signupPromo').hidden = !!accountState?.user || !(accountState?.signupBonusCredits > 0);
}

// Switch the engine to the free Microsoft tier and translate the page again.
document.getElementById('btnAcctFree').addEventListener('click', async () => {
  const resume = acctActions.dataset.code !== 'login_required';
  engine = 'microsoft';
  syncTierPicker();
  await setStorage({ engine });
  clearAccountCard();
  if (!currentTab || !resume) return;
  setStatus('dot-loading', t('popupTranslating'));
  try {
    updateUI(await api.tabs.sendMessage(currentTab.id, { type: 'resumeWithFast', targetLang: selLang.value, engine }));
  } catch (err) {
    setStatus('dot-off', t('popupTranslateFailed') + err.message);
  }
});

function updateUI(resp) {
  clearAccountCard();
  if (!resp) { setStatus('dot-off', t('popupNoConnection')); return; }
  if (ACCOUNT_CODES.includes(resp.code) && !resp.isTranslating) {
    showAccountPrompt(resp);
    return;
  }

  if (resp.isTranslating) {
    setStatus('dot-loading', t('popupProgress', resp.translatedCount || 0, resp.totalCount || 0));
    btnTranslate.disabled = true;
    return;
  }
  if (resp.isTranslated || resp.status === 'done') {
    const count = resp.count || resp.translatedCount || 0;
    // 0 段还报「已翻译 0 个段落」、按钮还翻成「恢复原文」，等于把失败演成成功。
    // 有引擎原话就把原话显示出来——这是用户唯一能看到的失败原因。
    if (!count) {
      setStatus('dot-off', resp.error ? t('popupEngineFailed', resp.error) : t('popupNothingTranslated'));
      btnTranslate.textContent = t('popupTranslatePage');
      btnTranslate.classList.remove('active');
      return;
    }
    const providers = {microsoft:'Microsoft', google:'Google', mymemory:'MyMemory'};
    setStatus('dot-on', resp.fallbackEngine ? t('popupSwitched', providers[resp.fallbackEngine]) : '');
    btnTranslate.textContent = t('popupRestore');
    btnTranslate.classList.add('active');
    return;
  }
  if (resp.status === 'removed') {
    setStatus('dot-off', '');
    btnTranslate.textContent = t('popupTranslatePage');
    btnTranslate.classList.remove('active');
    return;
  }
  setStatus('dot-off', '');
  btnTranslate.textContent = t('popupTranslatePage');
  btnTranslate.classList.remove('active');
}

function setStatus(dotClass, text) {
  document.getElementById('status').hidden = !text;
  statusDot.className = 'status-dot';
  if (dotClass === 'dot-on') statusDot.classList.add('on');
  if (dotClass === 'dot-loading') statusDot.classList.add('loading');
  statusText.textContent = '';
  linkify(text).forEach(n => statusText.appendChild(n));
}

// A failure that asks the user to go to the site ("log in at …", "top up at
// …") must be one click away, not a URL to retype: every http(s) address in
// a status line becomes a link that opens in a new tab.
const URL_RE = /https?:\/\/[^\s)）]+/g;
function linkify(text) {
  const out = [];
  let last = 0;
  for (const m of String(text).matchAll(URL_RE)) {
    if (m.index > last) out.push(document.createTextNode(text.slice(last, m.index)));
    const a = document.createElement('a');
    a.href = m[0];
    a.textContent = m[0];
    a.addEventListener('click', e => {
      e.preventDefault();
      api.tabs.create({ url: m[0] });
    });
    out.push(a);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(document.createTextNode(text.slice(last)));
  return out;
}

// ===== Storage 工具 =====

function getStorage(keys) {
  if (typeof browser !== 'undefined') return browser.storage.local.get(keys);
  return new Promise(resolve => chrome.storage.local.get(keys, resolve));
}
function setStorage(items) {
  if (typeof browser !== 'undefined') return browser.storage.local.set(items);
  return new Promise(resolve => chrome.storage.local.set(items, resolve));
}

// ===== 启动 =====
init().catch(console.error);
