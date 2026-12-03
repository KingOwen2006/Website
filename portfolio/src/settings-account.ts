import {accountFetch, loadCustomerAccount} from './customer-auth';
import {element} from './navigation';
import type {ShippingAddress} from '../../shared/shipping';

const status = element('#settings-account-status');
const dialog = element<HTMLDialogElement>('#settings-delivery-dialog');
const form = element<HTMLFormElement>('#settings-delivery-form');
const addressStatus = element('#settings-delivery-status');
const country = form.elements.namedItem('country') as HTMLSelectElement;

async function signedIn() {
  const clerk = await loadCustomerAccount();
  if (!clerk.user) {
    clerk.openSignIn({forceRedirectUrl: '/settings/'});
    return;
  }
  return clerk;
}

export async function openSecurity() {
  status.textContent = 'Loading account settings…';
  try {
    const clerk = await signedIn();
    if (clerk) clerk.openUserProfile({routing: 'hash'});
    status.textContent = '';
  } catch (error) { status.textContent = error instanceof Error ? error.message : 'Account settings could not open.'; }
}

export async function openDelivery() {
  status.textContent = 'Loading delivery address…';
  try {
    if (!await signedIn()) { status.textContent = ''; return; }
    const response = await accountFetch('/api/account?action=delivery');
    const data: {shipping?: ShippingAddress | null; countries?: string[]; error?: string} = await response.json();
    if (!response.ok || !data.countries?.length) throw new Error(data.error || 'Delivery settings could not load.');
    form.reset(); country.replaceChildren();
    const names = new Intl.DisplayNames(['en-GB'], {type: 'region'});
    for (const code of data.countries) country.add(new Option(names.of(code) ?? code, code));
    if (data.shipping) {
      for (const [key, value] of Object.entries(data.shipping)) {
        const input = form.elements.namedItem(key);
        if (input instanceof HTMLInputElement || input instanceof HTMLSelectElement) input.value = value;
      }
    }
    addressStatus.textContent = ''; status.textContent = '';
    dialog.showModal();
  } catch (error) { status.textContent = error instanceof Error ? error.message : 'Delivery settings could not open.'; }
}

element('#settings-delivery-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
  button.disabled = true; addressStatus.textContent = 'Saving…';
  try {
    const shipping = Object.fromEntries(new FormData(form));
    const response = await accountFetch('/api/account?action=delivery', {method: 'POST',
      headers: {'Content-Type': 'application/json'}, body: JSON.stringify(shipping)});
    const data: {error?: string} = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not save the address.');
    addressStatus.textContent = 'Saved for future orders.';
  } catch (error) { addressStatus.textContent = error instanceof Error ? error.message : 'Could not save the address.'; }
  finally { button.disabled = false; }
});
