// render.mjs — エスケープ・リンクの絞り込み・状態チップ・集計欄（portfolio-maker も同じ関数で任意の入力を描く）
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderPage, esc, ymd } from '../render.mjs';

const base = { name: '山田太郎', projects: [] };
const built = new Date(2026, 9, 24);

test('esc: HTML の特殊文字をすべて実体参照にする。null/undefined は空文字', () => {
  assert.equal(esc(`<a href="x" onclick='y'>&</a>`), '&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
  assert.equal(esc(null), '');
  assert.equal(esc(undefined), '');
  assert.equal(esc(0), '0');
});

test('ymd: ローカル日付を YYYY-MM-DD にする', () => {
  assert.equal(ymd(new Date(2026, 0, 5)), '2026-01-05');
});

test('renderPage: 利用者の文字列は生の HTML として出ない', () => {
  const evil = '<script>alert(1)</script>';
  const html = renderPage({
    name: evil, nameEn: evil, tagline: evil, about: [evil],
    projects: [{ id: 'p', title: evil, status: evil, summary: evil, points: [evil], stack: [evil] }],
    awards: [{ date: evil, title: evil, detail: evil }],
    skills: [{ group: evil, items: [evil] }],
    links: [{ label: evil, url: 'https://example.com/"><script>' }],
  }, { built });
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(!html.includes('"><script>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
});

test('renderPage: リンクは http(s) / mailto だけ出す', () => {
  const html = renderPage({
    ...base,
    links: [
      { label: 'GitHub', url: 'https://github.com/x' },
      { label: 'mail', url: 'mailto:a@example.com' },
      { label: 'js', url: 'javascript:alert(1)' },
      { label: 'js2', url: ' javascript:alert(1)' },
      { label: 'data', url: 'data:text/html,hi' },
      { label: 'empty', url: '' },
      { label: 'none' },
    ],
  }, { built });
  assert.ok(html.includes('href="https://github.com/x"'));
  assert.ok(html.includes('href="mailto:a@example.com"'));
  for (const bad of ['javascript:', 'data:text', '>empty<', '>none<']) assert.ok(!html.includes(bad), bad);
});

test('renderPage: 状態チップの色は既知の状態だけ。Object.prototype の名前は gray', () => {
  const chip = (status) => {
    const html = renderPage({ ...base, projects: [{ id: 'p', title: 't', status, summary: 's' }] }, { built });
    return html.match(/<span class="chip"[^>]*data-color="([^"]*)"/)[1];
  };
  assert.equal(chip('運用中'), 'green');
  assert.equal(chip('公開中'), 'blue');
  assert.equal(chip('試作'), 'gray');
  assert.equal(chip('謎'), 'gray');
  for (const s of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) assert.equal(chip(s), 'gray', s);
});

test('renderPage: 空のセクションは出さず、集計があれば数値欄を出す', () => {
  const p = { id: 'p', title: 't', summary: 's' };
  const none = renderPage({ ...base, projects: [p], awards: [], experience: [] }, { built });
  assert.ok(!none.includes('id="awards"'));
  assert.ok(!none.includes('class="stats"'));
  assert.ok(none.includes('<time datetime="2026-10-24">'));

  const stats = { p: { lines: 1234, tests: 5, commits: 0, lastMod: new Date(2026, 9, 1), metrics: [{ label: '件数', value: '10件' }] } };
  const html = renderPage({ ...base, projects: [p] }, { stats, built });
  assert.ok(html.includes('<dt>コード</dt><dd>1,234行</dd>'));
  assert.ok(html.includes('<dt>テスト</dt><dd>5件</dd>'));
  assert.ok(!html.includes('<dt>コミット</dt>'));   // 0 件は出さない
  assert.ok(html.includes('<dt>件数</dt><dd>10件</dd>'));
  assert.ok(html.includes('自動集計しています'));
});
