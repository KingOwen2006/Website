import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
for (const path of ['portfolio/dist/index.html', 'portfolio/dist/education/index.html', 'portfolio/dist/feed/index.html', 'portfolio/dist/settings/index.html'])
  assert.ok(existsSync(resolve(root, path)), `Missing portfolio page: ${path}`);
for (const path of ['portfolio/dist/shop', 'portfolio/dist/account', 'api/shop.ts', 'api/account.ts', 'api/checkout.ts', 'api/order-status.ts', 'api/stripe-webhook.ts'])
  assert.ok(!existsSync(resolve(root, path)), `WIP commerce route included: ${path}`);
const navigation = readFileSync(resolve(root, 'portfolio/src/navigation.ts'), 'utf8');
assert.ok(!/id: "(?:shop|account)"/.test(navigation), 'Commerce navigation is present');
const settings = readFileSync(resolve(root, 'portfolio/dist/settings/index.html'), 'utf8');
assert.ok(!/settings-(?:account|delivery|security)/.test(settings), 'Commerce controls are present');
for (const file of readdirSync(resolve(root, 'portfolio/dist/assets')).filter(path => path.endsWith('.js'))) {
  const code = readFileSync(resolve(root, 'portfolio/dist/assets', file), 'utf8');
  assert.ok(!/clerk\.com|clerk\.accounts|js\.stripe\.com|\/api\/(?:checkout|stripe-webhook|shop|account|order-status)/.test(code), `Commerce code included in ${file}`);
}
console.log('Main release verified: four portfolio pages; no shop, accounts, payment APIs or authentication SDKs.');
