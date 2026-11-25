// Local configuration checks only. No keys are printed and no Stripe calls run.
const env = process.env;
let failed = false;
function check(ok, message) { console.log(`${ok ? 'OK' : 'CHECK'}: ${message}`); if (!ok) failed = true; }
const mode = /^sk_(test|live)_/.exec(env.STRIPE_SECRET_KEY || '')?.[1];
check(Boolean(mode), 'STRIPE_SECRET_KEY must be a Stripe secret key (sk_test_ or sk_live_).');
check(/^pk_(test|live)_[A-Za-z0-9]+$/.test(env.STRIPE_PUBLISHABLE_KEY||'')&&/^pk_(test|live)_/.exec(env.STRIPE_PUBLISHABLE_KEY||'')?.[1]===mode,'STRIPE_PUBLISHABLE_KEY must match the secret key test/live mode and account.');
if (mode) console.log(`Stripe mode: ${mode}`);
check(/^whsec_\S+$/.test(env.STRIPE_WEBHOOK_SECRET || ''), 'STRIPE_WEBHOOK_SECRET must be the signing secret for this endpoint.');
function validUrl(value, api = false) {
  try {
    const url = new URL(value);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.username || url.password || url.search || url.hash || !(url.protocol === 'https:' || local && env.NODE_ENV !== 'production' && url.protocol === 'http:')) return null;
    if (api ? !url.pathname.replace(/\/$/, '').endsWith('/api') : !['', '/'].includes(url.pathname)) return null;
    return url;
  } catch { return null; }
}
const frontend = validUrl(env.FRONTEND_URL), api = validUrl(env.PUBLIC_API_URL, true);
check(Boolean(frontend), 'FRONTEND_URL must be the website origin, without a path.');
check(Boolean(api), 'PUBLIC_API_URL must be the backend API URL ending in /api.');
if (frontend) check((env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).includes(frontend.origin), 'ALLOWED_ORIGINS must include the exact frontend origin.');
if (api) console.log(`Webhook endpoint: ${api.href.replace(/\/$/, '')}/stripe/webhook`);
console.log(`Monthly donations: ${env.ENABLE_MONTHLY === 'false' ? 'disabled' : 'enabled'}`);
console.log('These checks do not validate credentials with Stripe. Confirm webhook and API key belong to the same account and test/live mode, then complete a sandbox payment.');
process.exitCode = failed ? 1 : 0;
