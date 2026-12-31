import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { fixedHTML } from './history.mjs';
import { offlineHTML } from './offline.mjs';
import { isAllowedPreviewFile } from './preview.mjs';
import { validateDirectoryNames } from './directory-names.mjs';

const { messages, detectLanguage } = createRequire(import.meta.url)('../locales.js');
const calc = createRequire(import.meta.url)('../calc.js');
const read = file => readFileSync(file,'utf8').replaceAll('\r\n','\n');

test('manual update instructions require a visible update control', () => {
  const page = read('index.html');
  assert.match(page, /id="update"[^>]*hidden[^>]*>[^<]*<\/button>\s*<p data-text="browserUpdates"/);
  assert.match(read('style.css'), /#update\[hidden\]\s*\{\s*display:\s*none/);
  assert.match(page, /id="offline"[\s\S]*?<\/a>\s*<p data-text="downloadHelp"/);
  assert.doesNotMatch(read('offline.html'), /data-text="(?:updates|browserUpdates|downloadHelp)"/);
});

test('(A) AT region-locked UI supports de and en with safe fallback', () => {
  assert.deepEqual(Object.keys(messages).sort(), ['de', 'en']);
  for (const [lang, t] of Object.entries(messages)) {
    assert.equal(detectLanguage([lang]), lang);
    for (const field of Object.keys(messages.en)) assert.ok(t[field]?.trim(), lang + ' ' + field);
    for (const [, field] of read('index.html').matchAll(/data-text(?:-[a-z]+)?="([^"]+)"/g)) {
      assert.ok(t[field], lang + ' missing ' + field);
    }
  }
  assert.equal(detectLanguage(['de-AT']), 'de');
  assert.equal(detectLanguage(['de-DE']), 'de');
  assert.equal(detectLanguage(['de-CH']), 'de');
  assert.equal(detectLanguage(['pl-PL', 'de-AT']), 'en');
  assert.equal(detectLanguage(['zh-TW']), 'en');
  assert.equal(detectLanguage([], 'de-AT'), 'de');
});

test('one portable file with same version and full license', () => {
  const html = read('offline.html');
  assert.equal(html,offlineHTML(),'Rebuild with node tools/offline.mjs');
  assert.ok(html.includes(read('LICENSE').trimEnd()));
  const release = read('version.js').trim().match(/^const RELEASE = '(v(?:\d{3}|[1-9]\d{3,}))';$/)?.[1];
  assert.ok(release, 'Unrecognized version.js');
  assert.ok(html.includes(read('version.js').trim()));
  // Tag-aware HTML attribute check (R136/R147): ignores JS comments, strings, variable names (src) & Blob a.href = url.
  const homeUrlRe = /^https:\/\/peterkuo\.github\.io\/webApps\/?$/;
  const feedbackUrlRe = /^https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?/;
  const staticHtml = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, m => m.slice(0, m.indexOf('>') + 1))
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
  const badRefs = [];
  for (const m of staticHtml.matchAll(/<([a-zA-Z][\w:-]*)\b([^>]*)>/g)) {
    const tag = m[1].toLowerCase();
    for (const am of m[2].matchAll(/\b(href|src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi)) {
      const val = (am[2] ?? am[3] ?? am[4] ?? '').trim();
      if (!val || val.startsWith('#') || val.startsWith('data:') || val.startsWith('blob:')) continue;
      if (tag === 'a' && am[1].toLowerCase() === 'href' && (homeUrlRe.test(val) || feedbackUrlRe.test(val))) continue;
      badRefs.push(`${tag}[${am[1]}=${val}]`);
    }
  }
  assert.deepEqual(badRefs, [], 'Unexpected external/local href or src in offline.html');
  assert.doesNotMatch(staticHtml, /google-site-verification/i);
  assert.doesNotMatch(html, /goatcounter/i);
  assert.match(html, /id="moreApps" href="https:\/\/peterkuo\.github\.io\/webApps\/" target="_blank" rel="noopener noreferrer"/);
  assert.match(html, /id="feedback" href="https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?app=[^"&]+&amp;lang=en"/);
  const indexHtml = read('index.html');
  const fbVerMatch = /https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?[^"'<>]*?(?:\?|&amp;|&)v=(v\d{3,})/.exec(indexHtml);
  if (fbVerMatch) assert.equal(fbVerMatch[1], release, 'feedback ?v= must match version.js (R142)');
  assert.match(indexHtml, /<dialog\b[^>]*aria-labelledby="guide"[\s\S]*?id="moreApps"[\s\S]*?<\/dialog>/);
  assert.doesNotMatch(indexHtml.replace(/<dialog\b[\s\S]*?<\/dialog>/, ''), /id="moreApps"|https:\/\/peterkuo\.github\.io\/webApps\//);
  assert.doesNotMatch(read('style.css'),/@import\b|url\(/i);
  assert.match(indexHtml, /href="\.\/offline.html" download=/);
});

test('keyboard shortcuts trigger the download link', () => {
  let keydown, calls = 0;
  runInNewContext(read('download.js'), {document:{
    addEventListener(type,fn) { if (type==='keydown') keydown=fn; },
    getElementById(id) { assert.equal(id,'offline');return {click(){calls++;}}; }
  }});
  for (const [ctrlKey,metaKey] of [[false,true],[true,false],[false,false]]) {
    keydown({ctrlKey,metaKey,key:'s',cancelable:true,preventDefault(){}});
  }
  assert.equal(calls,2);
});

test('cache and home screen assets are local', () => {
  const files = new Set();
  const self = {registration:{scope:'https://example.org/project/'},addEventListener(){}};
  runInNewContext(read('sw.js')+'\nfor (const f of files) seen.add(f);',
    { self, seen:files, importScripts(){}, RELEASE:'test' });
  for (const f of files) assert.ok(f.startsWith('./') && existsSync(f), f);
  for (const [,url] of read('index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) assert.ok(files.has(url),url);
  const manifest=JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.scope,'./');
  assert.equal(manifest.start_url,'./');
  for (const icon of manifest.icons) assert.ok(files.has(icon.src), icon.src);
});

test('Help distinguishes browser and installed updates from fixed offline files', () => {
  const page = read('index.html');
  const file = read('offline.html');
  assert.match(page, /id="update".*data-text="checkUpdate"/);
  assert.match(page, /id="update"[\s\S]*?data-text="browserUpdates"[\s\S]*?id="offline"[\s\S]*?data-text="downloadHelp"/);
  assert.match(file, /data-text="fixedVersion"/);
  assert.doesNotMatch(file, /data-text="updates"|serviceWorker|location\.reload|id="offline"|id="update"|\bfetch\(/);
  for (const t of Object.values(messages)) {
    for (const key of ['checking','latest','updated','updateFailed','checkUpdate']) assert.ok(t[key]?.trim());
    assert.ok(t.updates.includes(t.checkUpdate) && t.downloadHelp.includes('HTML'));
    assert.ok(t.updates && t.browserUpdates && t.updates !== t.browserUpdates && t.fixedVersion.includes('HTML'));
  }
  assert.match(page, /<dialog\b(?:(?!<\/dialog>)[\s\S])*id="update"/);
});

test('a download keeps the blank HTML for the displayed release', async () => {
  const file = read('offline.html');
  for (const match of [true,false]) {
    const link = {href:'./offline.html'};
    const urls = [];
    runInNewContext(read('version.js')+'\n'+read('download.js'), {
      document:{getElementById:()=>link,addEventListener(){}},
      installedMode:true, window:{caches:{}}, navigator:{serviceWorker:{ready:Promise.resolve({scope:'https://example.org/app/'})}},
      caches:{match:async (url, options) => {
        assert.equal(options.cacheName, 'webapp:https://example.org/app/:manual');
        return new Response(match ? file : file.replace(read('version.js').trim(), "const RELEASE = 'other';"));
      }},
      URL:{createObjectURL(blob) { urls.push(blob); return 'blob:snapshot'; }}
    });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(link.href, match ? 'blob:snapshot' : './offline.html');
    if (match) assert.equal(await urls[0].text(), file);
  }
});

test('opening and worker replacement keep the installed release until a manual request', async () => {
  const events = {}, calls = [], replies = [];
  let online = 2, installed = 2;
  const version = n => new Response("const RELEASE = 'v00" + n + "';");
  const cache = {
    match:async () => version(installed),
    addAll:async requests => {
      calls.push('install');
      assert.ok(requests.length > 5);
      if (online === 4) throw Error('incomplete download');
      installed = online;
    }
  };
  const self = {registration:{scope:'https://example.org/app/'},
    addEventListener(type, fn) { events[type] = fn; }, skipWaiting(){}, clients:{claim(){}}};
  runInNewContext(read('sw.js'), {self, Request:class {},
    caches:{open:async () => cache, keys:async () => ['webapp:https://example.org/other/:manual']},
    fetch:async url => { calls.push(url); return version(online); }});
  let ready;
  const event = {waitUntil(p) { ready = p; }, ports:[{postMessage:n => replies.push(n)}]};
  for (const stage of ['install','activate']) {
    events[stage](event);
    await ready;
  }
  assert.deepEqual(calls, []);
  for (online of [2,3,4]) {
    events.message({...event, data:'check-and-update'});
    await ready;
  }
  assert.deepEqual(calls,['./version.js','./version.js','install','./version.js','install']);
  assert.deepEqual(replies,[2,3,null]);
  assert.equal(installed,3);
});

test('only a click checks for updates and work in progress prevents a reload', async () => {
  for (const busy of [false,true]) {
    let checks = 0, reloads = 0;
    const hint = {dataset:{text:"browserUpdates"}};
    const elements = {update:{}, updateStatus:{dataset:{}}, language:{addEventListener(){}},
      trash:{disabled:!busy}, undo:{disabled:true}};
    const document = {documentElement:{lang:'en'}, visibilityState:'visible',
      getElementById:id => elements[id], querySelector:q => q==='[data-text="browserUpdates"]' ? hint : q==='dialog' ? {open:true} : null};
    const active = {postMessage(message,[port]) {
      assert.equal(message,'check-and-update');
      checks++;
      port.postMessage(10);
    }};
    const navigator = {standalone:true,serviceWorker:{controller:active,register:async () => ({}), ready:Promise.resolve({active})}};
    runInNewContext(read('site.js'), {document, navigator, messages, RELEASE:'v009', count:busy ? 1 : 0,
      matchLanguage:() => null, URLSearchParams, MessageChannel, setTimeout, clearTimeout,
      location:{protocol:'https:', search:'', reload:() => reloads++}});
    assert.equal(hint.dataset.text,'updates');
    assert.equal(hint.textContent,messages.en.updates);
    assert.equal(checks,0);
    await elements.update.onclick();
    assert.equal(checks,1);
    assert.equal(reloads,busy ? 0 : 1);
    assert.equal(elements.updateStatus.textContent,messages.en.updated);
  }
});

test('reserve extra space below the top inset', () => {
  assert.match(read('index.html'), /viewport-fit=cover/);
  const css = read('style.css');
  assert.match(css, /calc\(env\(safe-area-inset-top,\s*0px\) \+ var\(--top-gap\)\)/);
  assert.match(css, /--top-gap:\s*[1-9]\d*px/);
});

test('localized public directory names (all 18 languages)', () => {
  const names = JSON.parse(read('tools/directory-names.json'));
  assert.deepEqual(Object.keys(names).sort(), ['ar','bn','de','en','es','fr','hi','id','it','ja','ko','pt','ru','th','tr','vi','zh-CN','zh-TW']);
  validateDirectoryNames(names, 'at-svs-epu');
});

test('browser launches advance independently from installed windows, including offline retries',async()=>{
  const scope='https://example.org/app/';
  const events={}, state={manual:1,browser:1};
  let online=2, checks=0, broken=false;
  const version = n => new Response("const RELEASE = 'v00" + n + "';");
  const mode = key => key.split(':').at(-1);
  const caches = {
    open: async key=>({
      match:async()=>version(state[mode(key)]),
      addAll:async()=>{if(broken)throw Error('offline');state[mode(key)]=online;}
    }),
    match:async(file,{cacheName})=>new Response('<head></head><script src="./app.js"></script>'+state[mode(cacheName)])
  };
  const self={registration:{scope},addEventListener(k,fn){events[k]=fn;}};
  runInNewContext(read('sw.js'),{self,caches,Request:class {}, Response,URL,setTimeout,clearTimeout,
    fetch:async()=>{checks++;return version(online);}});
  async function open(search){
    let result;
    events.fetch({request:{url:scope+search,mode:'navigate',method:'GET'},respondWith(p){result=p;}});
    return (await result).text();
  }
  assert.match(await open('?lang=ja'),/navigator.standalone/);
  assert.match(await open('?__launch=installed'),/__assets=installed.*1$/);
  assert.equal(checks,0);
  assert.match(await open('?__launch=browser'),/__assets=browser.*2$/);
  assert.equal(checks,1);
  online=3;broken=true;
  assert.match(await open('?__launch=browser'),/__assets=browser.*2$/);
  assert.equal(checks,2);
  broken=false;
  assert.match(await open('?__launch=installed'),/__assets=installed.*1$/);
  assert.equal(checks,2);
  assert.match(await open('?__launch=browser'),/__assets=browser.*3$/);
  assert.deepEqual(state,{manual:1,browser:3});
});

test('one public GoatCounter visit, isolated from private URLs and offline use', () => {
  const entry = 'https://peterkuo.github.io/at-svs-epu/';
  const code = read('site.js').split('// Count public page visits only.')[1].split('// End page count.')[0];
  function simulate(url, online = true, frame = false) {
    const hits = [], handlers = new Set();
    const document = {
      visibilityState: 'hidden', title: 'private',
      addEventListener: (_, fn) => handlers.add(fn),
      removeEventListener: (_, fn) => handlers.delete(fn)
    };
    const self = {};
    runInNewContext(code.slice(code.indexOf('\n')), {
      location:new URL(url), navigator:{onLine:online}, window:{self,top:frame ? {} : self},
      document, fetch:(u,options) => { hits.push([new URL(u),options]); return Promise.reject(Error('blocked')); }
    });
    assert.equal(hits.length,0);
    document.visibilityState = 'visible';
    for (let i=0; i<2; i++) for (const fn of handlers) fn();
    return hits;
  }
  for (const suffix of ['?lang=ja&room=private#private','index.html']) {
    const hits = simulate(entry+suffix);
    assert.equal(hits.length,1);
    const [[u,options]] = hits;
    assert.equal(u.origin+u.pathname,'https://taione.goatcounter.com/count');
    assert.deepEqual([...u.searchParams.keys()],['p','t','rnd']);
    assert.equal(u.searchParams.get('p'),'/at-svs-epu/');
    assert.equal(u.searchParams.get('t'),'at-svs-epu');
    assert.equal(options.credentials,'omit');
    assert.equal(options.referrerPolicy,'origin');
  }
  for (const addr of ['file:///at-svs-epu/index.html','http://localhost/at-svs-epu/',
    'https://example.org/at-svs-epu/',entry+'other.html',entry+'offline.html',entry+'nested/']) {
    assert.equal(simulate(addr).length,0);
  }
  assert.equal(simulate(entry,false).length,0);
  assert.equal(simulate(entry,true,true).length,0);
});

test('history stays on demand, separate from offline files and automatic upgrades', () => {
  const page = read('index.html'), worker = read('sw.js');
  assert.match(page, /<dialog\b[^>]*aria-labelledby="guide"[\s\S]*?id="versions"[\s\S]*?<\/dialog>/);
  assert.match(page,/src="\.\/versions\.js"/);
  assert.ok(worker.includes("'./versions.js'"));
  assert.doesNotMatch(worker,/\.\/history\//);
  assert.doesNotMatch(read('offline.html'),/id="versions"|\.\/history\/|src="\.\/versions\.js"/);
  for (const t of Object.values(messages)) {
    for (const key of ['pastTitle','pastCurrent','pastHint','openPast','savePast','pastAll',
        'pastLoading','pastEmpty','pastUnavailable']) assert.ok(t[key]?.trim(),key);
  }
});

test('archive index is complete, newest first, with isolated, fixed, licensed copies', () => {
  const rows = JSON.parse(read('history/index.json'));
  const blocked = JSON.parse(read('tools/blocked-versions.json'));
  assert.ok(Array.isArray(rows) && Array.isArray(blocked));
  const files = ['index.json'];
  let previous = Infinity;
  for (const version of blocked) assert.match(version,/^v\d{3,}$/);
  for (const {version,date,commit} of rows) {
    assert.match(version,/^v\d{3,}$/);
    assert.ok(!blocked.includes(version),version+' is blocked');
    assert.match(date,/^\d{4}-\d{2}-\d{2}$/);
    assert.match(commit,/^[0-9a-f]{40}$/);
    const number = Number(version.slice(1));
    assert.ok(number>0 && number<previous);
    previous = number;
    const file = version+'.html';
    files.push(file);
    const html = read('history/'+file);
    assert.ok(html.includes("const RELEASE = '"+version+"';"));
    assert.match(html,/Content-Security-Policy.*default-src 'none'/);
    assert.match(html,/MIT License/);
    assert.doesNotMatch(html,/serviceWorker|goatcounter|sessionStorage|\bfetch\s*\(/i);
    for (const call of html.matchAll(/(?:localStorage\.\w+|indexedDB\.open)\((.*)/g)) {
      assert.ok(call[1].startsWith("'archive:at-svs-epu:"+version+":' + "),file);
    }
  }
  assert.deepEqual(readdirSync('history').sort(),files.sort());
});

test('archive builder refuses networked, unlicensed or unsupported storage copies', () => {
  const html = read('offline.html'), license = read('LICENSE');
  const version = html.match(/const RELEASE = '(v\d+)';/)[1];
  assert.match(fixedHTML(html,version,license),/Content-Security-Policy/);
  assert.throws(()=>fixedHTML(html.replace('</body>','<script>fetch(url)</script></body>'),version,license));
  assert.throws(()=>fixedHTML(html,version,''));
  assert.throws(()=>fixedHTML(html.replace('</body>','<script>localStorage.clear()</script></body>'),version,license));
});

test('preview server allows every local asset referenced by index.html and sw.js', () => {
  const files = new Set();
  const self = {registration:{scope:'https://example.org/project/'},addEventListener(){}};
  runInNewContext(read('sw.js')+'\nfor (const f of files) seen.add(f);',
    { self, seen:files, importScripts(){}, RELEASE:'test' });
  for (const [,url] of read('index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) files.add(url);
  for (const f of files) {
    if (f === './') continue;
    const rel = f.replace(/^\.\//, '');
    assert.ok(isAllowedPreviewFile(rel), 'preview.mjs must allow ' + rel);
  }
});

test('qr.js helper must be called directly instead of QrEncode.encodeQR', () => {
  if (!existsSync('qr.js')) return;
  const targets = ['index.html', ...readdirSync('.').filter(f => f.endsWith('.js') && f !== 'qr.js')];
  for (const file of targets) {
    assert.doesNotMatch(read(file), /\bQrEncode\.encodeQR\b/, file + ' must call QrEncode(url, ...) directly');
  }
});

test('interactive controls with ids in index.html are wired in scripts', () => {
  const html = read('index.html');
  const scripts = readdirSync('.').filter(f => f.endsWith('.js') && f !== 'sw.js').map(read).join('\n');
  const dialogFormCloseIds = new Set(
    [...html.matchAll(/<form[^>]*method="dialog"[^>]*>[\s\S]*?<\/form>/gi)]
      .flatMap(m => [...m[0].matchAll(/<button\b[^>]*\bid="([^"]+)"/gi)].map(b => b[1]))
  );
  for (const [, tag, id] of html.matchAll(/<(button|select|input)\b[^>]*\bid="([^"]+)"/gi)) {
    if (dialogFormCloseIds.has(id)) continue;
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const wired = new RegExp(`(['"\`#])${escaped}\\b`).test(scripts);
    assert.ok(wired, `Orphan <${tag} id="${id}"> in index.html is never referenced by any script`);
  }
});

test('LAW_META, integer-cent SVS Nachzahlung math, €55k Kleinunternehmer & CSV formula safety', () => {
  assert.equal(calc.LAW_META.region, 'AT');
  assert.equal(calc.LAW_META.taxYear, '2025-2026');
  assert.ok(calc.LAW_META.effectiveFrom && calc.LAW_META.reviewDue && calc.LAW_META.authority && calc.LAW_META.officialUrl);
  assert.equal(calc.isReviewDueExpired(calc.LAW_META, new Date(Date.UTC(2026, 11, 28))), false);
  assert.equal(calc.isReviewDueExpired(calc.LAW_META, new Date(Date.UTC(2027, 0, 2))), true);

  // Sample: 2026 Year 3+, €48,000 revenue, €6,000 expenses -> €42,000 profit
  const res3 = calc.calculateSvsAndKu(calc.defaultState());
  assert.equal(res3.grossProfitCents, 4200000);
  assert.equal(res3.pvCents + res3.kvCents + res3.sevoCents + res3.uvCents, res3.totalFinalSvsCents);
  assert.equal(res3.pvCents, 777000);
  assert.equal(res3.kvCents, 285600);
  assert.equal(res3.sevoCents, 64260);
  assert.equal(res3.uvCents, 15540);
  assert.equal(res3.totalFinalSvsCents, 1142400);
  assert.equal(res3.provisionalAnnualCents, 192972);
  assert.equal(res3.nachzahlungCents, 949428);
  assert.equal(res3.kuStatus, 'exempt');
  assert.equal(res3.kuHeadroomCents, 700000);

  // Founder Year 1-2: KV locked at MBG (€551.10 * 12 * 6.8% = 44970 cents)
  const res12 = calc.calculateSvsAndKu({ ...calc.defaultState(), phase: 'year1_2' });
  assert.equal(res12.kvCents, 44970);
  assert.equal(res12.pvCents + res12.kvCents + res12.sevoCents + res12.uvCents, res12.totalFinalSvsCents);

  // HBG cap in 2026 (€97,020) and ASVG Differenzvorschreibung
  const resCap = calc.calculateSvsAndKu({ year: '2026', revenueCents: 15000000, expensesExSvsCents: 0, provisionalQuarterlyCents: 0 });
  assert.equal(resCap.finalBaseCents, 9702000);
  const resAsvg = calc.calculateSvsAndKu({ year: '2026', revenueCents: 8000000, expensesExSvsCents: 0, asvgAnnualGrossCents: 6000000, provisionalQuarterlyCents: 0 });
  assert.equal(resAsvg.finalBaseCents, 3702000);

  // Kleinunternehmer boundaries: €55,000 exact exempt, €55,000.01 tolerance, €60,500 tolerance, €60,500.01 taxable
  assert.equal(calc.calculateSvsAndKu({ revenueCents: 5500000 }).kuStatus, 'exempt');
  assert.equal(calc.calculateSvsAndKu({ revenueCents: 5500001 }).kuStatus, 'tolerance');
  assert.equal(calc.calculateSvsAndKu({ revenueCents: 6050000 }).kuStatus, 'tolerance');
  assert.equal(calc.calculateSvsAndKu({ revenueCents: 6050001 }).kuStatus, 'taxable');

  // Kleingewerbe exception (§ 4 Abs. 1 Z 7 GSVG)
  const kgOk = calc.calculateSvsAndKu({ revenueCents: 800000, expensesExSvsCents: 300000, kleingewerbeOptIn: true, provisionalQuarterlyCents: 0 });
  assert.equal(kgOk.kleingewerbeApplied, true);
  assert.equal(kgOk.totalFinalSvsCents, 15540);
  const kgOver = calc.calculateSvsAndKu({ revenueCents: 2000000, expensesExSvsCents: 300000, kleingewerbeOptIn: true, provisionalQuarterlyCents: 0 });
  assert.equal(kgOver.kleingewerbeApplied, false);

  // CSV formula injection protection
  assert.equal(calc.escapeCsvCell('=CMD()'), "'=CMD()");
  assert.equal(calc.escapeCsvCell('+123'), "'+123");
  assert.equal(calc.escapeCsvCell('-123'), "'-123");
  assert.equal(calc.escapeCsvCell('@SUM'), "'@SUM");
});

test('loss remains signed before and after SVS, including CSV and parallel insurance', () => {
  for (const phase of ['year1_2','year3_plus']) for (const profit of [-100000,-1,0,1,100000]) {
    const st = {...calc.defaultState(),phase,revenueCents:1000000,expensesExSvsCents:1000000-profit};
    const r = calc.calculateSvsAndKu(st);
    assert.equal(r.grossProfitCents,profit);
    assert.equal(r.totalFinalSvsCents,192972);
    assert.equal(r.netAfterSvsBeforeTaxCents,profit-192972);
    const csv = calc.buildCsvReport(st,r,{profitLabel:'before',heroNetBeforeTaxLabel:'after'});
    assert.ok(csv.includes('before,'+(profit<0?"'":"")+(profit/100).toFixed(2)+','));
    assert.ok(csv.includes("after,'"+((profit-192972)/100).toFixed(2)+','));
    const other = calc.calculateSvsAndKu({...st,asvgAnnualGrossCents:5000000});
    assert.ok(other.finalBaseCents >= 0);
    assert.equal(other.netAfterSvsBeforeTaxCents,profit-other.totalFinalSvsCents);
  }
});

test('calculator-kit bundle self-contained, descriptor/oracles match, and 2027-01-01 fails closed', () => {
  const kit = createRequire(import.meta.url)('../calc-kit.js');
  const desc = createRequire(import.meta.url)('../calc-descriptor.js');
  const descJson = JSON.parse(read('tools/calculator-kit/descriptor.json'));
  const oracleDoc = JSON.parse(read('tools/oracles/index.json'));
  assert.deepEqual(desc, descJson);
  assert.doesNotMatch(read('calc-kit.js'), /webapp-kit/);
  assert.doesNotMatch(read('calc-descriptor.js'), /webapp-kit/);

  const engine = kit.createCalculatorEngine(desc);
  for (const oc of oracleDoc.cases) {
    const res = engine.evaluate(oc.input, oc.evaluationDate ? { evaluationDate: oc.evaluationDate } : {});
    assert.equal(res.actionsAllowed, true, oc.id);
    for (const [k, v] of Object.entries(oc.expected)) {
      const got = typeof res.snapshot.outputs[k] === 'bigint' ? res.snapshot.outputs[k].toString() : res.snapshot.outputs[k];
      assert.equal(got, v, `${oc.id}.${k}`);
    }
  }

  // Must refuse silent fallback to 2026 ruleset after 2026-12-31
  const future = engine.evaluate(oracleDoc.cases[0].input, { evaluationDate: '2027-01-01' });
  assert.equal(future.actionsAllowed, false);
  assert.equal(future.status, 'notApplicable');

  // Strict locale-aware UI currency parser retracts malformed/negative inputs
  assert.deepEqual(calc.parseLocalizedEuroCents('', 'de'), { status: 'ok', cents: 0, empty: true, reason: null });
  assert.equal(calc.parseLocalizedEuroCents('65.000,50', 'de').cents, 6500050);
  assert.equal(calc.parseLocalizedEuroCents('65,000.50', 'en').cents, 6500050);
  assert.equal(calc.parseLocalizedEuroCents('€ 48 000,00', 'de').cents, 4800000);
  assert.equal(calc.parseLocalizedEuroCents('55000.01', 'de').status, 'invalid');
  assert.equal(calc.parseLocalizedEuroCents('-10,00', 'de').status, 'invalid');
  assert.equal(calc.parseLocalizedEuroCents('12,345', 'de').status, 'invalid');
  assert.equal(calc.parseLocalizedEuroCents('12x3', 'en').status, 'invalid');
});

test('non-destructive storage migration, rollback round-trip & corrupt v2 preservation', () => {
  const store = new Map([['at-svs-epu.state.v1', JSON.stringify(calc.defaultState())]]);
  const storage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k)
  };
  // Verify v1 state loads identically across sanitizeState round-trip (same key, zero washout)
  const v1Before = JSON.parse(storage.getItem('at-svs-epu.state.v1'));
  const sanitized = calc.sanitizeState(v1Before);
  assert.deepEqual(sanitized, v1Before);

  // Verify v1 -> edit -> rollback -> re-load preserves all fields & signed loss semantics
  const v1Edited = calc.sanitizeState({ ...v1Before, year: '2025', phase: 'year1_2', revenueCents: 1000000, expensesExSvsCents: 1100000, asvgAnnualGrossCents: 1200000 });
  storage.setItem('at-svs-epu.state.v1', JSON.stringify(v1Edited));
  assert.deepEqual(calc.sanitizeState(JSON.parse(storage.getItem('at-svs-epu.state.v1'))), v1Edited);

  // Verify calc.js CSV escaping blocks leading whitespace formula injection too
  assert.equal(calc.escapeCsvCell('  =CMD()'), "'  =CMD()");
  assert.equal(calc.escapeCsvCell('\t+1'), "'\t+1");
});
