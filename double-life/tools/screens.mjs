// Opens every screen of the built app at phone size, looks for errors, cut-off text and elements outside the screen,
// and saves a picture of each: node tools/screens.mjs <out folder> [width] [height]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { serve } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [out = '/tmp/screens', w = '412', h = '915'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const srv = await serve(), browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: Number(process.env.SCALE ?? 1), hasTouch: true, isMobile: true });
const errors = [], missing = new Set(); let n = 0;
page.on('pageerror', e => errors.push(`error: ${e.message}`));
page.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errors.push(`console: ${m.text().slice(0, 200)}`); });
page.on('response', r => { if (r.status() >= 400) missing.add(r.url().replace(srv.url, '')); });
page.on('request', r => { if (!r.url().startsWith(srv.url) && !/^(data|blob):/.test(r.url())) errors.push(`network request: ${r.url()}`); });
export const wait = ms => page.waitForTimeout(ms);
const check = () => page.evaluate(() => {
  const bad = [], W = innerWidth, H = innerHeight;
  for (const el of document.querySelectorAll('button, h1, h2, h3, h4, h5, p, b, small, em, span, time, input')) {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    if (!r.width || !r.height || s.visibility === 'hidden' || +s.opacity === 0) continue;
    if (el.closest('.scene, .avatar, .chips, .cast, .faces, .meter, .badge')) continue;
    const t = (el.textContent ?? '').trim().slice(0, 40);
    if (r.right > W + 1 || r.left < -1) bad.push(`outside: <${el.tagName.toLowerCase()} ${el.className}> "${t}" ${Math.round(r.left)}..${Math.round(r.right)}`);
    if (el.children.length === 0 && el.scrollWidth > el.clientWidth + 2 && s.textOverflow !== 'ellipsis' && s.overflow !== 'visible') bad.push(`cut: <${el.tagName.toLowerCase()} ${el.className}> "${t}"`);
    if (el.tagName === 'BUTTON' && (r.height < 27 || r.width < 27)) bad.push(`too small to tap: "${t}" ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  for (const group of ['.choices .opt', '.menu button', '.tabs button', '.phone nav button', '.keys button', '.sheet-body > .btn', '.end-body .btn']) {
  const btn = [...document.querySelectorAll(group)].map(e => e.getBoundingClientRect()).filter(r => r.width);
  for (let i = 0; i < btn.length; i++) for (let j = i + 1; j < btn.length; j++) { const a = btn[i], b = btn[j]; if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) bad.push('two buttons overlap'); }
  }
  return [...new Set(bad)];
});
const shot = async name => { await wait(650); const bad = await check(); await page.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-${name}.png` }); for (const b of bad) errors.push(`${name}: ${b}`); };
const tap = async sel => { await page.locator(sel).first().click({ timeout: 6000 }); };
/** plays until a condition holds, choosing at random but repeatable */
let seed = 7; const rnd = k => (seed = (seed * 1103515245 + 12345) % 2147483648) % k;
async function playUntil(cond, max = 700) {
  for (let i = 0; i < max; i++) {
    if (await page.evaluate(cond)) return true;
    const st = await page.evaluate(() => document.querySelector('.ending') ? 'end' : document.querySelector('.calling') ? 'call' : document.querySelector('.choices') ? 'choice' : document.querySelector('.broken small') ? 'broken' : 'text');
    if (st === 'end' || st === 'broken') return st === 'broken' ? (errors.push('story broke'), false) : false;
    if (st === 'call') await page.locator('.calling button').click();
    else if (st === 'choice') { const o = page.locator('.choices .opt'); await o.nth(rnd(await o.count())).click().catch(() => undefined); }
    else await page.evaluate(() => document.querySelector('.card, .log')?.click());
    await wait(12);
  }
  return false;
}
try {
  await page.goto(srv.url); await page.waitForSelector('.welcome', { timeout: 9000 }); await shot('welcome-name');
  await page.fill('.field', 'Vesna'); await tap('.btn.main'); await shot('welcome-look');
  await tap('.looks button:nth-child(3)'); await tap('.btn.main'); await tap('.check'); await shot('welcome-themes');
  await tap('.btn.main'); await page.waitForSelector('.home'); await wait(700); await shot('home');
  await tap('.tabs button:nth-child(2)'); await wait(500); await shot('library');
  await tap('.chips.small button:nth-child(1)'); await shot('categories'); await tap('.sheet header .ib');
  await page.fill('.search input', 'stop'); await shot('library-search'); await tap('.story'); await wait(500); await shot('story');
  await page.evaluate(() => { document.querySelector('.story-page').scrollTop = 520; }); await shot('story-lower');
  await page.evaluate(() => { document.querySelector('.story-page').scrollTop = 0; }); await tap('.actions .btn.main'); await page.waitForSelector('.card'); await shot('chapter-card');
  await playUntil(() => document.querySelectorAll('.narr').length > 3); await shot('player-text');
  await playUntil(() => !!document.querySelector('.choices')); await shot('player-choice');
  if (await playUntil(() => !!document.querySelector('.chatcard .bub.them:nth-of-type(3)') && !document.querySelector('.choices'))) await shot('player-chat');
  if (await playUntil(() => !!document.querySelector('.timer'))) await shot('player-timer');
  await playUntil(() => !!document.querySelector('.event.clue')); await shot('player-clue');
  await tap('.top .ib[aria-label=Phone]'); await shot('phone-messages'); if (await page.locator('.who').count()) { await tap('.who'); await shot('phone-thread'); await tap('.phone > header .ib'); }
  for (const [i, k] of [[2, 'calls'], [3, 'gallery'], [4, 'board']]) { await tap(`.phone nav button:nth-child(${i})`); await shot(`phone-${k}`); }
  await tap('.phone > header .ib'); await tap('.top .ib[aria-label=Menu]'); await shot('menu');
  await tap('.menu button:nth-child(1)'); await shot('read-back'); await tap('.sheet header .ib'); await tap('.menu button:nth-child(2)'); await shot('saves'); await tap('.saverow'); await wait(200);
  await playUntil(() => document.querySelectorAll('.choices .opt').length > 3); await shot('player-choice-4');
  await playUntil(() => !!document.querySelector('.ending'), 2500); await wait(900); await shot('ending');
  await tap('.end-body .btn:last-child'); await wait(400); await tap('.tabs button:nth-child(3)'); await shot('collection');
  await tap('.chips button:nth-child(3)'); await shot('collection-pictures');
  await tap('.tabs button:nth-child(4)'); await shot('settings'); await page.evaluate(() => { document.querySelector('.scroll').scrollTop = 9999; }); await shot('settings-lower');
  await page.evaluate(() => { document.querySelector('.scroll').scrollTop = 0; }); await page.locator('.row', { hasText: 'PIN lock' }).click(); await shot('pin'); await tap('.cover-all .btn.quiet');
} catch (e) { errors.push(`stopped: ${String(e).split('\n')[0]}`); await page.screenshot({ path: `${out}/99-stopped.png` }); }
const uniq = [...new Set(errors)];
console.log(`${n} screens at ${w}x${h}. Problems: ${uniq.length}. Missing files: ${missing.size}`);
for (const e of uniq.slice(0, 40)) console.log(' -', e);
if (missing.size) console.log('   missing:', [...missing].slice(0, 8).join(', '));
await browser.close(); srv.close(); process.exit(uniq.length ? 1 : 0);
