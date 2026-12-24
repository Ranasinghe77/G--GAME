// Behaviour test of the built app: first start, both modes, saving, closing, reopening without any server, PIN, theme switches,
// back button, save slots, backup text. node tools/app-test.mjs
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serve } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const dir = mkdtempSync(join(tmpdir(), 'folio-')), srv = await serve(); let ctx, page, bad = 0; const errors = [];
const open = async () => {
  ctx = await chromium.launchPersistentContext(dir, { viewport: { width: 393, height: 851 }, hasTouch: true, isMobile: true });
  page = ctx.pages()[0] ?? await ctx.newPage(); page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (!r.url().startsWith(srv.url) && !/^(data|blob):/.test(r.url())) errors.push(`network: ${r.url()}`); });
  await page.goto(srv.url); await page.waitForSelector('.welcome, .home, .lock', { timeout: 9000 }); await wait(400);
};
const wait = ms => new Promise(r => setTimeout(r, ms)), has = sel => page.locator(sel).count().then(n => n > 0), text = sel => page.locator(sel).first().innerText();
const tap = sel => page.locator(sel).first().click({ timeout: 6000 }), btn = name => page.getByRole('button', { name, exact: false }).first().click({ timeout: 6000 });
const ok = (name, good, more = '') => { console.log(`${good ? 'ok  ' : 'FAIL'} ${name}${more ? `  (${more})` : ''}`); if (!good) bad++; };
let seed = 3; const rnd = k => (seed = (seed * 1103515245 + 12345) % 2147483648) % k;
/** plays n replies, returns how the last page starts */
async function play(n) {
  for (let i = 0, c = 0; c < n && i < 4000; i++) {
    const st = await page.evaluate(() => document.querySelector('.ending') ? 'end' : document.querySelector('.calling') ? 'call' : document.querySelector('.choices .opt') ? 'choice' : document.querySelector('.broken small') ? 'broken' : 'text');
    if (st === 'broken') throw new Error(`story broke: ${await text('.broken')}`);
    if (st === 'end') { await btn(/Turn the page|Play again/); c++; }
    else if (st === 'call') await page.evaluate(() => document.querySelector('.calling button')?.click());
    else if (st === 'choice') { const o = page.locator('.choices .opt'); await o.nth(rnd(await o.count())).click({ timeout: 2000 }).then(() => { c++; }, () => undefined); }
    else await page.evaluate(() => document.querySelector('.card, .log')?.click());
    await wait(10);
  }
}
const toChoice = async () => { for (let i = 0; i < 900 && !(await has('.choices .opt')); i++) { if (await has('.calling button')) await page.evaluate(() => document.querySelector('.calling button')?.click()); else if (await has('.ending')) await btn(/Turn the page|Play again/); else await page.evaluate(() => document.querySelector('.card, .log')?.click()); await wait(12); } return (await page.locator('.choices .opt').allInnerTexts()).join(' / '); };
try {
  await open(); ok('first start asks for the name', await has('.welcome .field'));
  await page.fill('.field', 'Vesna'); await btn('Go on'); await btn('That is me'); ok('adult question blocks the way', await page.locator('.btn.main').isDisabled()); await tap('.check'); await btn('Open the door'); await page.waitForSelector('.home'); ok('greets her by name', /Vesna/.test(await text('.home')));
  // Secret Mode
  await tap('.bigcard.secret'); await play(45); const a = await toChoice(); const m1 = await page.locator('.meter').evaluateAll(e => e.map(x => x.getAttribute('aria-label')).join(', ')); ok('Secret Mode runs through 45 replies', a.length > 5, m1);
  ok('exit button is always visible', await page.locator('.ib.exit').isVisible());
  // the app is killed without any goodbye, and started again
  await wait(150); await ctx.close(); await open(); ok('opens at the home screen again', await has('.home')); await tap('.bigcard.secret'); const b = await toChoice(); const m2 = await page.locator('.meter').evaluateAll(e => e.map(x => x.getAttribute('aria-label')).join(', '));
  ok('Secret Mode goes on at the same reply', a === b, a === b ? b.slice(0, 60) : `${a}  <>  ${b}`); ok('meters are the same', m1 === m2, m2);
  await play(6);
  // back button
  await page.evaluate(() => document.dispatchEvent(new Event('goback', { cancelable: true }))); await wait(300); ok('back button opens the menu of the story', await has('.menu')); await btn('Save and leave'); await wait(400); ok('save and leave goes home', await has('.home'));
  // library, slots
  await tap('.tabs button:nth-child(2)'); await wait(300); const all = await page.locator('.ptop small').innerText(); await tap('.story'); await wait(300); await page.locator('.actions .btn').first().click(); await play(4); const c = await toChoice();
  await tap('[aria-label=Menu]'); await btn('Save slots'); await wait(300); await tap('.saverow'); await wait(300); await play(3); await tap('[aria-label=Menu]').catch(() => undefined); await wait(200); await btn('Save slots'); await wait(300); await tap('.saverow'); await wait(200); await page.locator('.sheet .btn.main').last().click(); await wait(500); const d = await toChoice(); ok('a save slot brings the same moment back', c === d, d.slice(0, 60));
  await tap('.ib.exit'); await wait(400);
  // themes
  const settings = async () => { await tap('.tabs button:nth-child(4)'); await wait(300); };
  await settings(); const rows = page.locator('.page button', { hasText: /Exhibitionism/ }); await rows.first().click(); await wait(200); await tap('.tabs button:nth-child(2)'); await wait(300); const less = await page.locator('.ptop small').innerText();
  ok('a theme that is switched off disappears from the library', +less < +all, `${all} -> ${less}`); ok('no chip for it either', !(await page.locator('.chips').first().innerText()).includes('Exhibitionism'));
  await settings(); await rows.first().click(); await wait(200);
  // PIN
  await page.getByText('PIN lock').click(); await wait(300); const pin = async s => { for (const k of s) await page.locator('.keys button', { hasText: new RegExp(`^${k}$`) }).first().click(); await wait(350); };
  await pin('2580'); await pin('2580'); await wait(500); await ctx.close(); await open(); ok('PIN lock at the next start', await has('.lock') && !(await has('.home'))); await pin('1111'); ok('wrong PIN stays outside', await has('.lock')); await pin('2580'); ok('right PIN opens', await has('.home'));
  ok('PIN is not stored in clear', !(await page.evaluate(() => JSON.stringify(localStorage))).includes('2580'));
  // backup
  await settings(); await btn(/Backup/); await wait(200); await page.locator('.sheet .btn').first().click(); await wait(200); const t = await page.locator('.sheet textarea').inputValue(); ok('backup text', t.length > 40, `${t.length} letters`);
  await page.locator('.sheet textarea').fill('nonsense'); await btn('Bring it back'); await wait(150); ok('a wrong backup is refused', /not a backup/.test(await text('.sheet'))); await page.locator('.sheet textarea').fill(t); await btn('Bring it back'); await wait(150); ok('the backup comes back', /back/.test(await text('.sheet')));
} catch (e) { ok('the test ran to its end', false, String(e.message).slice(0, 300)); await page.screenshot({ path: join(process.env.OUT ?? tmpdir(), 'app-test.png') }).catch(() => undefined); }
ok('no script errors, no network requests', !errors.length, [...new Set(errors)].slice(0, 5).join(' | ')); await ctx.close(); srv.close?.(); rmSync(dir, { recursive: true, force: true }); console.log(bad ? `${bad} problems` : 'ALL GOOD'); process.exit(bad ? 1 : 0);
