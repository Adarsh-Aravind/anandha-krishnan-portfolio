// Checks what search engines and AI assistants read. Run after a build: node scripts/check-search.mjs [live address]
import fs from 'node:fs';
import path from 'node:path';
const live = process.argv[2], bad = [], ok = (test, what) => test || bad.push(what);
const get = async (f) => { if (!live) return fs.existsSync(`dist/${f}`) ? fs.readFileSync(`dist/${f}`, 'utf8') : ''; const r = await fetch(live + f); return r.ok ? r.text() : ''; };
const [home, privacy, lost, map, llms] = await Promise.all(['index.html', 'privacy.html', '404.html', 'sitemap.xml', 'llms.txt'].map(get));
const one = (html, re, what) => { const all = [...html.matchAll(re)]; ok(all.length === 1, `${what}: found ${all.length}`); return all[0]?.[1] ?? ''; };
const plain = (html) => html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');

const site = one(home, /<link rel="canonical" href="([^"]+)"/g, 'home canonical');
ok(one(privacy, /<link rel="canonical" href="([^"]+)"/g, 'privacy canonical') === `${site}privacy.html`, 'privacy canonical address');
ok(lost.includes('content="noindex"'), '404 noindex');
const title = one(home, /<title>([^<]+)</g, 'title'), description = one(home, /<meta name="description" content="([^"]+)"/g, 'description');
ok(title.length <= 65, `title is ${title.length} long`); ok(description.length <= 160, `description is ${description.length} long`);
one(home, /<h1>([\s\S]*?)<\/h1>/g, 'h1');
for (const p of ['og:title', 'og:description', 'og:image', 'og:url', 'og:type']) one(home, new RegExp(`property="${p}" content="([^"]+)"`, 'g'), p);

const text = plain(home), graph = JSON.parse(one(home, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, 'schema data'))['@graph'];
const [page, person, paper] = ['ProfilePage', 'Person', 'ScholarlyArticle'].map((t) => graph.find((n) => n['@type'] === t));
ok(page.mainEntity['@id'] === person['@id'] && paper.author[0]['@id'] === person['@id'], 'schema ids');
const facts = [person.name, 'Anandhan', person.email.slice(7), person.affiliation.name, person.alumniOf.name, 'Cherthala', ...person.knowsLanguage, paper.headline, ...paper.author.slice(1).map((a) => a.name), paper.pageStart, paper.pageEnd];
for (const f of facts) { ok(text.includes(f), `not on the page: ${f}`); ok(llms.includes(f), `not in llms.txt: ${f}`); }

const urls = [...map.matchAll(/<loc>([^<]+)</g)].map((m) => m[1]);
ok(urls.length === 3, 'sitemap addresses');
for (const u of [...urls, ...[...llms.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]).filter((x) => x.startsWith(site)), `${site}og.jpg`]) {
  ok(u.startsWith(site), `outside the site: ${u}`);
  const f = u.slice(site.length) || 'index.html';
  ok(live ? (await fetch(live + f, { method: 'HEAD' })).ok : fs.existsSync(path.join('dist', f)), `missing: ${u}`);
}
for (const [n, t] of Object.entries({ home, privacy, lost })) {
  for (const p of ['og:title', 'og:image'].filter(() => n !== 'lost')) ok(t.includes(`property="${p}"`), `${n}: no ${p}`);
  for (const [, href] of t.matchAll(/<link rel="(?:icon|apple-touch-icon|manifest)" href="([^"]+)"/g)) {
    const f = href.slice(new URL(site).pathname.length);
    ok(live ? (await fetch(live + f, { method: 'HEAD' })).ok : fs.existsSync(path.join('dist', f)), `${n}: missing icon ${href}`);
  }
}
for (const [n, t] of Object.entries({ home, privacy, lost, map, llms })) {
  ok(!t.includes('{{'), `${n}: unfilled address`);
  ok(!/(?<![\w.-])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![\w.-])|href="tel:|"telephone"/.test(t), `${n}: looks like a phone number`);
}
console.log(bad.length ? bad.map((b) => `FAILED ${b}`).join('\n') : `search data ok: ${facts.length} facts agree, ${urls.length} sitemap addresses, title ${title.length}, description ${description.length}`);
process.exitCode = bad.length ? 1 : 0;
