// Headless screenshots of the interface (offscreen frames mirrored onto the canvas, because headless Chrome loses the
// device on the canvas swap chain here). Drives the real UI through its DOM and writes PNGs to hillclimb/runs/ui/
// (gitignored). Starts vite in this process on port 5230 and stops it afterwards.
//
//   node scripts/ui-check.mjs [--sizes 1440x900,390x844] [--preset parana-amethyst] [--only start,free,growing,workshop,plane,opened]
//                             [--grow-seconds 6] [--flow pause,regrow,depth,close,plane,tilt,crack,newgeode,highlight] [--port 5230]
//   --preset free picks the free grow card, edits its stage list (a third stage of calcite, pulses and a fluid pH) and grows that.
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'hillclimb', 'runs', 'ui');
mkdirSync(outDir, { recursive: true });

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; };
const sizes = opt('sizes', '1440x900,390x844').split(',').map((s) => s.split('x').map(Number));
const preset = opt('preset', 'parana-amethyst');
const only = opt('only', 'start,free,growing,workshop,plane,opened,paused,paused-opened,paused-mid').split(',');
const flow = opt('flow', '').split(',').filter(Boolean);
const growSeconds = Number(opt('grow-seconds', 6));
const PORT = Number(opt('port', 5230));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const server = await createServer({ root, logLevel: 'error', server: { port: PORT, strictPort: true } });
await server.listen();
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist'],
});
let failed = false;
try {
  for (const [W, H] of sizes) {
    const tag = `${W}x${H}`;
    const phone = W < 700;
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: phone, hasTouch: phone });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) { console.log(`[${tag}] console ${m.type()}: ${m.text()}`); if (m.type() === 'error') failed = true; } });
    page.on('pageerror', (e) => { console.log(`[${tag}] page error: ${e.message}`); failed = true; });
    const shot = async (name) => { if (only.includes(name)) { await wait(700); await page.screenshot({ path: join(outDir, `${name}-${tag}.png`) }); console.log('wrote', `${name}-${tag}.png`); } };
    const phase = () => page.evaluate(() => document.getElementById('ui').dataset.phase);
    const until = (p, timeout = 240_000) => page.waitForFunction((p) => document.getElementById('ui')?.dataset.phase === p, p, { timeout });

    await page.goto(`http://localhost:${PORT}/?offscreen=1&scale=0.5`);
    await until('start', 60_000);
    await wait(3000);
    await shot('start');

    await page.locator(`input.card-input[value="${preset}"]`).check({ force: true });
    if (preset === 'free') {
      // free grow: the editor opens under the cards; add a calcite stage, give stage 2 pulses and stage 1 an alkaline fluid
      const type = (sel, v) => page.locator(sel).evaluate((el, v) => { el.value = String(v); el.dispatchEvent(new Event('change', { bubbles: true })); }, v);
      if (await page.locator('.free').isHidden()) { console.log('free: the editor did not open'); failed = true; }
      await page.getByRole('button', { name: 'Add a stage' }).click();
      await page.locator('#free-s2-mineral').selectOption('calcite');
      await type('#free-s1-pulses', 12);
      await type('#free-s0-fluid-pH', 8.5);
      // typed with the keyboard and confirmed with Enter: the focused field must show the snapped value, not what was typed
      await page.locator('#free-s0-tempFromC').fill('999');
      await page.locator('#free-s0-tempFromC').press('Enter');
      // a structural edit from the keyboard keeps focus on the stage that moved
      await page.locator('#free-s1-earlier').focus();
      await page.keyboard.press('Enter');
      const moved = await page.evaluate(() => ({ focus: document.activeElement?.id, first: document.getElementById('free-s0-mineral').value }));
      console.log('free: after Move stage 2 earlier =', JSON.stringify(moved));
      if (moved.focus !== 'free-s0-mineral' || moved.first !== 'quartz') failed = true; // stage 1 has no Earlier, so focus falls to its mineral
      await page.locator('#free-s0-later').focus();
      await page.keyboard.press('Enter'); // and back: chalcedony first again
      const back = await page.evaluate(() => ({ focus: document.activeElement?.id, first: document.getElementById('free-s0-mineral').value }));
      console.log('free: after Move stage 1 later =', JSON.stringify(back));
      if (back.focus !== 'free-s1-later' || back.first !== 'chalcedony') failed = true;
      const shown = await page.evaluate(() => ({
        stages: document.querySelectorAll('.free-stage').length,
        t0: document.getElementById('free-s0-tempFromC').value,
        drive: !!document.getElementById('free-s2-calciteDrive'),
        total: document.querySelector('.free .start-actions .fine').textContent,
      }));
      console.log('free: editor =', JSON.stringify(shown));
      if (shown.stages !== 3 || shown.t0 !== '230' || !shown.drive) failed = true;
      await type('#free-s0-tempFromC', 40);
      await page.locator('.free').scrollIntoViewIfNeeded();
      await shot('free');
    }
    await page.getByRole('button', { name: 'Start growing' }).click();
    await until('growing', 120_000);
    // a fast speed so something visible grows in a few seconds
    await page.locator('#speed').evaluate((el) => { el.value = '800'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await wait(growSeconds * 1000);
    await shot('growing');

    if (phone) { await page.locator('.dials > summary').click(); await shot('dials'); await page.locator('.dials > summary').click(); }

    if (flow.includes('keys')) {
      // keyboard: Enter opens the drawer and moves focus into it, Escape closes it and gives focus back
      await page.getByRole('button', { name: 'Workshop' }).focus();
      await page.keyboard.press('Enter');
      await wait(400);
      const inDrawer = await page.evaluate(() => document.activeElement?.textContent);
      await page.keyboard.press('Escape');
      await wait(400);
      const back = await page.evaluate(() => ({ focus: document.activeElement?.textContent, inert: document.getElementById('workshop').hasAttribute('inert') }));
      console.log('keys: focus in drawer =', JSON.stringify(inDrawer), '| after Escape =', JSON.stringify(back));
    }
    await page.getByRole('button', { name: 'Workshop' }).click();
    await shot('workshop');
    await page.getByRole('button', { name: 'Close the workshop' }).click();

    if (flow.includes('pause')) {
      // issue 72: stop after every stage, cut the halted geode, close it, resume; then Pause halts mid-stage
      const intro = () => page.locator('.cut-intro').textContent();
      await page.locator('#stop-after').selectOption('each');
      await until('grown').catch(async (e) => {
        console.log('pause: no halt, state', await page.evaluate(() => ({ phase: document.getElementById('ui').dataset.phase, age: document.querySelector('.tl-labels')?.textContent, stop: document.getElementById('stop-after').value, opts: [...document.querySelectorAll('#stop-after option')].map((o) => o.value) })));
        throw e;
      });
      await shot('paused');
      console.log('pause: at a stage end =', JSON.stringify(await intro()));
      await page.getByRole('button', { name: 'Saw and polish' }).click();
      await until('opened', 60_000);
      await shot('paused-opened');
      console.log(`[${tag}] paused info:\n` + (await page.locator('.zones').first().evaluate((el) => [...el.querySelectorAll('li')].map((li) => `  ${li.querySelector('h3').textContent}: ${li.querySelector('p').textContent}`).join('\n'))));
      if (flow.includes('highlight')) {
        // issue 73 with 72: the time zone of a geode cut while growing shows the stage that was just grown
        if (await page.locator('.info').evaluate((e) => e.hidden)) await page.getByRole('button', { name: 'What you see', exact: true }).first().click();
        const time = page.locator('.zone[data-zone="time"].pickable');
        if (!(await time.count())) { console.log(`[${tag}] highlight: the time zone of a halted geode is not pickable`); failed = true; }
        else {
          await time.scrollIntoViewIfNeeded();
          if (phone) await time.locator('.zone-pick').tap(); else await time.hover();
          await wait(900);
          await page.screenshot({ path: join(outDir, `hl-time-paused-${tag}.png`) });
          console.log('wrote', `hl-time-paused-${tag}.png`);
          if (phone) await time.locator('.zone-pick').tap(); else await page.mouse.move(5, 5);
        }
      }
      await page.getByRole('button', { name: 'Close it again' }).click();
      await until('grown', 20_000);
      await page.locator('#stop-after').selectOption('end');
      await page.getByRole('button', { name: 'Resume' }).click();
      await until('growing', 5_000);
      await wait(1500);
      await page.getByRole('button', { name: /^Pause growth/ }).click();
      await until('grown', 20_000);
      await shot('paused-mid');
      console.log('pause: mid-stage =', JSON.stringify(await intro()));
      await page.getByRole('button', { name: 'Resume' }).click();
      await until('growing', 5_000);
    }
    if (flow.includes('regrow')) {
      // a dial change shows "regrow" and applies on click
      await page.locator('#dial-silica').evaluate((el) => { el.value = '900'; el.dispatchEvent(new Event('input', { bubbles: true })); });
      await shot('regrow-pending');
      await page.getByRole('button', { name: /^Regrow with/ }).first().click();
      await until('loading', 20_000).catch(() => {});
      await until('growing', 120_000);
      await wait(2500);
      await shot('regrown');
    }
    if (flow.includes('depth')) {
      // burial depth dial: regrow badge, the gradient dial says it does nothing here, the P-T readout follows the regrow
      const set = (id, v) => page.locator(`#dial-${id}`).evaluate((el, v) => { el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })); }, v);
      if (phone) await page.locator('.dials > summary').click();
      await page.locator('#dial-burial').scrollIntoViewIfNeeded();
      await set('burial', 400); // slider 0..1000 over 0..6000 m: about 2400 m
      await shot('depth-dials');
      if (phone) await page.locator('.dials > summary').click();
      await page.getByRole('button', { name: 'Workshop' }).click();
      await page.locator('.workshop [data-key="fluidPressureRatio"]').scrollIntoViewIfNeeded();
      await shot('depth-workshop');
      const pt = async () => page.locator('.tl-pt').textContent();
      console.log('depth: readout before regrow =', JSON.stringify(await pt()));
      await page.locator('.workshop-foot .btn.primary').click(); // the drawer's own regrow button, also reachable on a phone
      await until('loading', 20_000).catch(() => {});
      await until('growing', 120_000);
      await wait(1500);
      if (await page.locator('.workshop.open').count()) await page.getByRole('button', { name: 'Close the workshop' }).click();
      await page.locator('.tl-seg').nth(1).click();
      console.log('depth: readout after regrow, stage 2 pinned =', JSON.stringify(await pt()));
      await shot('depth-pt');
    }
    // a short preset can already be grown after the grow-seconds wait: then there is nothing to click
    if ((await phase()) === 'growing') await page.getByRole('button', { name: 'Grow to the end' }).click({ timeout: 5000 }).catch(() => {});
    await until('grown');
    await shot('plane');

    if (flow.includes('tilt')) {
      // an enhydro only: "Tilts the geode" shows a cut-away window, a drag tilts the geode and the bubble moves
      const tiltBtn = page.getByRole('button', { name: 'Tilts the geode' });
      await tiltBtn.waitFor({ state: 'visible', timeout: 30_000 });
      await tiltBtn.click();
      await wait(600);
      await shot('tilt-level');
      const box = await page.locator('.drag-surface').boundingBox();
      const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
      for (const [name, dx, dy] of [['tilt-a', 110, 0], ['tilt-b', 90, 70]]) {
        await page.mouse.move(cx, cy);
        await page.mouse.down();
        await page.mouse.move(cx + dx, cy + dy, { steps: 8 });
        await page.mouse.up();
        await shot(name);
      }
      await page.getByRole('button', { name: 'Level it' }).click();
      await page.getByRole('button', { name: 'Turns the plane' }).click();
    }
    await page.getByRole('button', { name: 'Saw and polish' }).click();
    await until('opened', 60_000);
    if (flow.includes('tilt')) { await wait(300); await shot('opened-early'); await wait(4500); await shot('opened-drained'); }
    await shot('opened');
    // the "What you see" text, so a preset's wording can be checked against what it grew
    console.log(`[${tag}] info (${preset}):\n` + (await page.locator('.zones').first().evaluate((el) => [...el.querySelectorAll('li')].map((li) => `  ${li.querySelector('h3').textContent}: ${li.querySelector('p').textContent}`).join('\n'))));
    if (flow.includes('highlight')) {
      // issue 73: each pickable zone of "What you see" highlights its part of the geode; a mouse hovers it, a phone taps it
      const zones = await page.locator('.zone.pickable').evaluateAll((els) => els.map((e) => e.dataset.zone));
      // a phone opens the geode with the card folded away: open it first
      if (await page.locator('.info').evaluate((e) => e.hidden)) await page.getByRole('button', { name: 'What you see', exact: true }).first().click();
      const lit = () => page.locator('.zone.lit').evaluateAll((els) => els.map((e) => e.dataset.zone));
      const hlShot = async (name) => { await wait(900); await page.screenshot({ path: join(outDir, `${name}-${tag}.png`) }); console.log('wrote', `${name}-${tag}.png`); };
      for (const id of zones) {
        const li = page.locator(`.zone[data-zone="${id}"]`);
        await li.scrollIntoViewIfNeeded();
        if (phone) await li.locator('.zone-pick').tap(); else await li.hover();
        const now = await lit();
        if (now.length !== 1 || now[0] !== id) { console.log(`[${tag}] highlight: ${id} not lit (${now})`); failed = true; }
        await hlShot(`hl-${id}`);
        if (phone) {
          await li.locator('.zone-pick').tap(); // a second tap lets go
          if ((await lit()).length) { console.log(`[${tag}] highlight: ${id} stays lit after a second tap`); failed = true; }
        }
      }
      if (!phone) {
        // a click pins the zone, leaving keeps it; a second click lets go
        const first = page.locator(`.zone[data-zone="${zones[0]}"]`);
        await first.locator('.zone-pick').click();
        await page.mouse.move(5, 5);
        if ((await lit()).join() !== zones[0]) { console.log(`[${tag}] highlight: a click does not pin ${zones[0]}`); failed = true; }
        await first.locator('.zone-pick').click();
        await page.mouse.move(5, 5);
        if ((await lit()).length) { console.log(`[${tag}] highlight: a second click does not let go`); failed = true; }
      }
      await hlShot('hl-none');
      console.log(`[${tag}] highlight zones: ${zones.join(', ')}`);
    }
    if (flow.includes('close')) {
      await page.getByRole('button', { name: 'Close it again' }).click();
      await until('grown', 20_000);
      await shot('closed');
    }
    if (flow.includes('plane')) {
      // drag on the geode turns the plane; the slider moves it
      const box = await page.locator('.drag-surface').boundingBox();
      const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx + 110, cy - 50, { steps: 8 });
      await page.mouse.up();
      await page.locator('#plane-pos').evaluate((el) => { el.value = '45'; el.dispatchEvent(new Event('input', { bubbles: true })); });
      await shot('plane-dragged');
    }
    if (flow.includes('crack')) {
      await page.getByRole('button', { name: 'Crack it open' }).click();
      await until('opened', 60_000);
      await shot('cracked');
    }
    if (flow.includes('newgeode')) {
      await page.getByRole('button', { name: 'New geode' }).click();
      await until('start', 20_000);
      if (preset === 'free') {
        const kept = await page.evaluate(() => ({ open: !document.querySelector('.free').hidden, stages: document.querySelectorAll('.free-stage').length }));
        console.log('free: after New geode =', JSON.stringify(kept));
        if (!kept.open || kept.stages !== 3) failed = true;
      }
      await shot('start-again');
    }
    console.log(tag, 'phase', await phase());
    await ctx.close();
  }
} finally {
  await browser.close();
  await server.close();
}
if (failed) process.exitCode = 1;
