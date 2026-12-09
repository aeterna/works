import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const siteDir = path.join(root, 'site');
const briefDir = path.join(root, 'docs', 'site-brief');

const readSite = (name) => fs.readFileSync(path.join(siteDir, name), 'utf8');
const visibleText = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');

test('1. required site files exist', () => {
  for (const rel of [
    'index.html',
    'privacy.html',
    'terms.html',
    'styles.css',
    'assets/mascot-256.png',
  ]) {
    assert.equal(fs.existsSync(path.join(siteDir, rel)), true, `Missing site/${rel}`);
  }
});

test('2. index.html metadata, sections, nav links, and footer links', () => {
  const html = readSite('index.html');
  assert.match(html, /<html[^>]*\blang="th"/i);
  assert.match(html, /<title>[^<]+<\/title>/i);
  assert.match(html, /<meta[^>]*\bname="description"[^>]*\bcontent="[^"]+"/i);
  assert.match(html, /<meta[^>]*\bname="viewport"[^>]*\bcontent="[^"]+"/i);

  const ids = ['top', 'how', 'packages', 'work', 'contact'];
  for (const id of ids) {
    assert.match(html, new RegExp(`id="${id}"`), `Missing section #${id}`);
  }

  const navMatch = html.match(/<nav\b[\s\S]*?<\/nav>/i);
  assert.ok(navMatch, 'Missing <nav>');
  for (const id of ['how', 'packages', 'work', 'contact']) {
    assert.match(navMatch[0], new RegExp(`href="#${id}"`), `Nav missing #${id}`);
  }

  const footerMatch = html.match(/<footer\b[\s\S]*?<\/footer>/i);
  assert.ok(footerMatch, 'Missing <footer>');
  assert.match(footerMatch[0], /href="privacy\.html"/);
  assert.match(footerMatch[0], /href="terms\.html"/);
});

test('3. index.html shows rate 800 and all package prices', () => {
  const html = readSite('index.html');
  for (const price of ['800', '2,700', '5,400', '17,900', '35,900', '53,800']) {
    assert.equal(html.includes(price), true, `Missing price ${price}`);
  }
});

test('4. no external scripts or non-Google-Fonts stylesheets', () => {
  for (const page of ['index.html', 'privacy.html', 'terms.html']) {
    const html = readSite(page);
    assert.equal(/<script\b[^>]*\bsrc\s*=/i.test(html), false, `${page} has <script src=>`);
    const links = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]);
    for (const tag of links) {
      if (/rel=["']stylesheet["']/i.test(tag)) {
        const href = tag.match(/href=["']([^"']+)["']/i)?.[1] ?? '';
        const isLocal = !/^https?:\/\//i.test(href) && !href.startsWith('//');
        const isGoogleFonts = href.startsWith('https://fonts.googleapis.com/');
        assert.equal(isLocal || isGoogleFonts, true, `${page} disallowed stylesheet: ${href}`);
      }
    }
  }
});

test('5. no banned discount/promo words in any page', () => {
  const banned = ['ส่วนลด', 'ลดราคา', 'discount', 'โปรโมชั่น'];
  for (const page of ['index.html', 'privacy.html', 'terms.html']) {
    const lower = readSite(page).toLowerCase();
    for (const word of banned) {
      assert.equal(lower.includes(word), false, `${page} contains banned word: ${word}`);
    }
  }
});

test('6. no { or } placeholders left in visible text', () => {
  for (const page of ['index.html', 'privacy.html', 'terms.html']) {
    const text = visibleText(readSite(page));
    assert.equal(/[{}]/.test(text), false, `${page} contains { or } in visible text`);
  }
  const indexText = visibleText(readSite('index.html'));
  for (const ph of ['[ลิงก์เชิญ Discord]', '[อีเมลติดต่อ]', '[วันที่นับ]']) {
    assert.equal(indexText.includes(ph), true, `index.html missing ${ph}`);
  }
  const privacyText = visibleText(readSite('privacy.html'));
  for (const ph of ['[วันที่มีผล]', '[ชื่อผู้ควบคุมข้อมูล]', '[อีเมลติดต่อ]', '[30]']) {
    assert.equal(privacyText.includes(ph), true, `privacy.html missing ${ph}`);
  }
  const termsText = visibleText(readSite('terms.html'));
  for (const ph of ['[วันที่มีผล]', '[ชื่อผู้รับจ้าง]', '[อีเมลติดต่อ]']) {
    assert.equal(termsText.includes(ph), true, `terms.html missing ${ph}`);
  }
});

test('7. privacy.html and terms.html contain all ## headings from markdown', () => {
  const extractH2 = (mdFile) =>
    fs
      .readFileSync(path.join(briefDir, mdFile), 'utf8')
      .split('\n')
      .filter((line) => line.startsWith('## '))
      .map((line) => line.replace(/^##\s+/, '').trim());

  const privacyText = visibleText(readSite('privacy.html'));
  for (const heading of extractH2('privacy.md')) {
    assert.equal(privacyText.includes(heading), true, `privacy.html missing heading: ${heading}`);
  }

  const termsText = visibleText(readSite('terms.html'));
  for (const heading of extractH2('terms.md')) {
    assert.equal(termsText.includes(heading), true, `terms.html missing heading: ${heading}`);
  }
});
