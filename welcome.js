'use strict';
const api = typeof browser !== 'undefined' ? browser : chrome;
const button = document.getElementById('try');
const result = document.getElementById('demoResult');
async function translateSample() {
  if (button.disabled) return;
  button.disabled = true;
  result.hidden = false;
  result.textContent = YLI18n.t('popupTranslating');
  try {
    const { engine } = await api.storage.local.get('engine');
    const targetLang = picker.value;
    const response = await api.runtime.sendMessage({
      type: 'translate', engine: ['google','mymemory'].includes(engine) ? engine : 'microsoft', sourceLang: 'en',
      targetLang, text: document.getElementById('sample').textContent,
    });
    result.textContent = response?.success ? response.translation : response?.error || YLI18n.t('popupTranslateFailed');
  } catch (error) {
    result.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}
button.addEventListener('click', translateSample);
document.addEventListener('keydown', event => {
  if (event.altKey && event.code === 'KeyT') {
    event.preventDefault();
    translateSample();
  }
});
api.runtime.onMessage.addListener(message => {
  if (message.type === 'welcomeTranslate' && message.tabId === welcomeTabId) translateSample();
});

const picker = document.getElementById('targetLang');
let welcomeTabId;
async function initializeWelcome() {
  welcomeTabId = (await api.tabs.getCurrent())?.id;
  const stored = await api.storage.local.get(['targetLang','welcomeSignupDismissed']);
  const locale = api.i18n.getUILanguage();
  for (const row of YLLangs.ALL) picker.add(new Option(YLI18n.langLabel(row),row[0]));
  const tag = new Intl.Locale(locale);
  const preferred = tag.language === 'zh' ? (tag.maximize().script === 'Hant' ? 'zh-TW' : 'zh-CN') : tag.language;
  picker.value = stored.targetLang || preferred;
  if (!picker.value) picker.value = 'en';
  if (!stored.targetLang) await api.storage.local.set({targetLang:picker.value});
  if (stored.welcomeSignupDismissed) document.querySelector('.banner').hidden = true;
}
picker.addEventListener('change', () => api.storage.local.set({targetLang:picker.value}));
document.getElementById('signup').onclick = () => api.runtime.sendMessage({type:'oiLogin'});
document.getElementById('dismiss').onclick = () => {
  document.querySelector('.banner').hidden = true;
  api.storage.local.set({welcomeSignupDismissed:true});
};
initializeWelcome();
api.runtime.sendMessage({type:'oiAuthStatus'}).then(result => {
  const promo = document.getElementById('welcomePromo');
  promo.removeAttribute('data-i18n');
  promo.textContent = YLI18n.signupText(result?.signupBonusCredits, 'welcomeSignupAI');
}).catch(() => {});
if (/Edg\//.test(navigator.userAgent)) {
  const pin = document.querySelector('.howto .ik:last-child');
  if (pin) {
    pin.textContent = '◉';
    pin.setAttribute('aria-label', 'Show in toolbar');
    pin.title = 'Show in toolbar';
  }
}
