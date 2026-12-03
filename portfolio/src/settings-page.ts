import "./styles.css";
import { element, mountNavigation } from "./navigation";
import { accents, readPreferences, savePreferences, themes } from "./preferences";

mountNavigation("settings");

const form = element<HTMLFormElement>("#site-preferences");
const back = element<HTMLAnchorElement>("#settings-back");
const previous = URL.parse(document.referrer);
if (previous?.origin === location.origin && previous.pathname !== location.pathname) {
  back.href = previous.pathname + previous.search;
  back.addEventListener("click", (event) => {
    if (event.button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    history.back();
  });
}

function syncForm() {
  const preferences = readPreferences();
  for (const input of form.querySelectorAll<HTMLInputElement>("input[type=radio]")) {
    input.checked = input.value === preferences[input.name as keyof typeof preferences];
  }
  element<HTMLInputElement>('#education-visible').checked = preferences.educationVisible;
}

syncForm();
element<HTMLInputElement>('#education-visible').addEventListener('change', event => {
  savePreferences({...readPreferences(), educationVisible: (event.currentTarget as HTMLInputElement).checked});
});
window.addEventListener("pageshow", (event) => {
  if (event.persisted) syncForm();
});
window.addEventListener("storage", syncForm);
form.addEventListener("submit", (event) => event.preventDefault());
form.addEventListener("change", () => {
  const values = new FormData(form);
  const previous = readPreferences();
  savePreferences({
    theme: themes.find((theme) => theme === values.get("theme")) ?? previous.theme,
    accent: accents.find((accent) => accent === values.get("accent")) ?? previous.accent,
    educationVisible: values.get('educationVisible') === 'on',
  });
});

for (const [id, action] of [['settings-security', 'openSecurity'], ['settings-delivery', 'openDelivery']] as const) {
  element<HTMLButtonElement>(`#${id}`).addEventListener('click', async event => {
    const button = event.currentTarget as HTMLButtonElement;
    button.disabled = true;
    try { await (await import('./settings-account'))[action](); }
    catch { element('#settings-account-status').textContent = 'Account settings could not load. Please try again.'; }
    finally { button.disabled = false; }
  });
}
