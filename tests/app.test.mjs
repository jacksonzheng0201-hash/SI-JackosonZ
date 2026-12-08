import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { goalTypes, validGoal, progress, treeStage, addProgress, leavesForProgress } from '../public/goals.js';
import { articles, featuredArticle, comics } from '../public/articles.js';
import { containsPersonalInformation } from '../public/privacy.js';
import { loadState, saveState, removeGoal } from '../public/storage.js';

const goal = { kind: 'litter', target: 10, completed: 0 };

test('AI routing keeps Vercel and local requests separate from Qoder Functions', async () => {
  const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  const routing = app.slice(app.indexOf('const isGitHubPages ='), app.indexOf('const stageNames ='));
  for (const [url, base] of [
    ['http://127.0.0.1:4317/', '/api'],
    ['https://garden.vercel.app/', '/api'],
    ['https://garden.example/', '/api'],
    ['https://garden.qoder.website/', '/functions/v1/app'],
  ]) {
    for (const name of ['config', 'ask', 'privacy-warning']) {
      assert.equal(runInNewContext(`${routing}\naiPath(name)`, { location: new URL(url), name }), `${base}/${name}`);
    }
  }
  assert.equal(runInNewContext(`${routing}\nisGitHubPages`, { location: new URL('https://example.github.io/garden/') }), true);
});

test('Vercel bundles the required public assets and AI instruction files only', async () => {
  const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.equal(config.functions['server.mjs'].includeFiles, '{public/**,BRIEF.md,NOTES.md}');
});

test('the GitHub Pages entry opens public with a relative redirect and fallback link', async () => {
  const entry = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(entry, /http-equiv="refresh" content="0; url=\.\/public\/"/);
  assert.match(entry, /href="\.\/public\/"/);
});

test('page assets and home navigation stay inside a GitHub project path', async () => {
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const assets = [...html.matchAll(/<(?:link|script)\b[^>]*(?:href|src)="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(assets, ['./favicon.svg', './style.css', './app.js']);
  assert.match(html, /class="brand" href="\.\/"/);
  assert.doesNotMatch(html, /(?:href|src)="\//);
  for (const base of ['http://127.0.0.1:4317/', 'https://example.github.io/SI-JackosonZ/public/']) {
    for (const asset of assets) {
      assert.equal(new URL(asset, base).pathname, new URL(base).pathname + asset.slice(2));
      assert.ok((await readFile(new URL(`../public/${asset.slice(2)}`, import.meta.url))).length > 0);
    }
  }
});

test('progress uses the exact accessible custom bar without the large number line', async () => {
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /id="progress-percent"|<progress\b/);
  assert.match(html, /<div id="growth-progress" class="growth-progress" role="progressbar"[^>]*aria-valuemin="0"[^>]*aria-valuemax="100"[^>]*aria-valuenow="0"><span id="growth-progress-fill" class="growth-progress-fill"><\/span><\/div>/);
  assert.match(app, /\$\('growth-progress'\)\.setAttribute\('aria-valuenow', String\(percent\)\)/);
  assert.match(app, /\$\('growth-progress'\)\.setAttribute\('aria-valuetext', `\$\{percent\}%`\)/);
  assert.match(app, /\$\('growth-progress-fill'\)\.style\.width = `\$\{percent\}%`/);
});

test('progress and tree transitions stay smooth and respect reduced motion', async () => {
  const css = await readFile(new URL('../public/style.css', import.meta.url), 'utf8');
  assert.match(css, /\.growth-progress-fill\{[^}]*transition:width \.35s cubic-bezier\(\.22,1,\.36,1\)/);
  assert.match(css, /\.tree-grown\{[^}]*transition:transform \.9s cubic-bezier\(\.22,1,\.36,1\),opacity \.4s ease/);
  assert.match(css, /\.tree-seed,\.tree-sprout\{[^}]*transition:transform \.5s cubic-bezier\(\.22,1,\.36,1\),opacity \.35s ease/);
  assert.match(css, /\.tree-fruit\{[^}]*transition:opacity \.5s ease \.2s/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{\*,\*::before,\*::after\{animation:none!important;transition:none!important;scroll-behavior:auto!important\}\}/);
});

test('uplifting copy changes with the tree while progress stays factual', async () => {
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  const css = await readFile(new URL('../public/style.css', import.meta.url), 'utf8');
  assert.match(html, /<p class="uplift-note" id="uplift-note">/);
  assert.match(html, /A symbolic tree\. Your recorded actions, not a verified climate measurement\./);
  assert.match(app, /\$\('uplift-note'\)\.textContent = encouragement\[goal \? stage \+ 1 : 0\]/);
  assert.match(app, /Your first sprout is here\. Small steps really do add up\./);
  assert.match(app, /You’re more than halfway there\. Keep going—you’ve got this\./);
  assert.match(app, /You did it\. Your care and consistency turned a small goal into something beautiful\./);
  assert.match(css, /\.uplift-note\{[^}]*background:#eef3e8/);
});

test('the Growth Shop includes free articles and the leaf-powered comic shelf', async () => {
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(html, /id="article-shelf"/);
  assert.match(html, /class="comic-shop"/);
  assert.match(html, /id="leaf-balance" aria-live="polite"/);
  assert.match(html, /id="comic-shelf"/);
  assert.match(html, /id="comic-feedback" role="status"/);
});

test('every tree milestone is reached at the right percentage', () => {
  for (let completed = 0; completed <= 10; completed++) {
    assert.equal(progress({ ...goal, completed }), completed * 10);
    assert.equal(treeStage({ ...goal, completed }), Math.floor(completed / 2));
  }
  assert.equal(progress(null), 0);
});

test('only positive, measurable and bounded goals are allowed', () => {
  for (const kind of Object.keys(goalTypes)) assert.equal(validGoal({ ...goal, kind }), true);
  for (const target of [0, -1, Infinity, NaN, 10001, 1.5, '10']) assert.equal(validGoal({ ...goal, target }), false);
  assert.equal(validGoal({ ...goal, kind: '__proto__' }), false);
  assert.equal(validGoal({ kind: 'electricity', target: 0.3, completed: 0.1 }), true);
  assert.equal(validGoal({ ...goal, completed: 11 }), false);
});

test('progress rejects negative, fractional item counts and over-reporting', () => {
  assert.deepEqual(addProgress(goal, 2), { ...goal, completed: 2 });
  for (const amount of [-1, 0, 1.5, Infinity, NaN, 11]) assert.equal(addProgress(goal, amount), null);
  assert.deepEqual(addProgress({ kind: 'electricity', target: 0.3, completed: 0.1 }, 0.2), { kind: 'electricity', target: 0.3, completed: 0.3 });
});

test('every goal type can reach full bloom through valid recorded steps', () => {
  const examples = [
    ['litter', 5, 1],
    ['materials', 4, 1],
    ['food', 2, 1],
    ['electricity', 0.3, 0.1],
    ['prevention', 3, 1],
  ];
  for (const [kind, target, step] of examples) {
    let current = { kind, target, completed: 0 };
    for (let i = 0; i < Math.round(target / step); i++) {
      current = addProgress(current, step);
      assert.ok(validGoal(current));
    }
    assert.equal(progress(current), 100);
    assert.equal(treeStage(current), 5);
  }
});

test('recorded progress earns one leaf per ten percentage points', () => {
  assert.equal(leavesForProgress(0, 100), 10);
  assert.equal(leavesForProgress(0, 20), 2);
  assert.equal(leavesForProgress(20, 40), 2);
  assert.equal(leavesForProgress(33, 66), 3);
  assert.equal(leavesForProgress(66, 100), 4);
  assert.equal(leavesForProgress(100, 100), 0);
  assert.equal(leavesForProgress(50, 40), 0);
});

test('common personal details are blocked and safe goal questions are allowed', () => {
  for (const text of ['My address is 123 Example Street', '123 Example Street', 'test@example.invalid', 'My name is Example Person', 'My school is Example School', 'I go to Example Middle School', 'I live at 123 Imaginary Road', '555-010-1234', 'My phone number is 555 123 4567', '+1 800 555 0199', 'password: not-a-real-password', 'test [at] example [dot] invalid']) {
    assert.equal(containsPersonalInformation(text), true, text);
  }
  for (const text of ['I collected 2 of 10 items. What next?', 'How can I reuse a bag?', 'In 2018, 8.7% of plastic waste was recycled.', 'How can I stop food waste?', 'I go to the park near my house and pick up bottles.', 'I live in a small apartment building.', 'My school is out of recycling bags.', 'My number is 10 because that is my goal.', 'There is one good 1 way to reuse bags.', 'Is 2018 2019 or 1 2 3 4 5 6 7 8 a good target?', 'What is the secret to recycling more? My secret is reusing jars.']) {
    assert.equal(containsPersonalInformation(text), false, text);
  }
});

test('all shop articles are unique, linked, and ready for every goal', () => {
  const ids = articles.map(a => a.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(articles.map(article => article.emoji), ['🛍️', '🥗', '🐦']);
  assert.deepEqual(Object.keys(goalTypes).map(featuredArticle), ['little-cleanup', 'bag-comeback', 'leftover-remix', 'leftover-remix', 'bag-comeback']);
  for (const article of articles) {
    assert.equal(article.category.length > 0, true);
    assert.ok(article.preview.length > 0 && article.question.length > 0);
    assert.equal(article.paragraphs.length >= 3, true);
    assert.equal(typeof article.action === 'string' && article.action.length > 0, true);
    const url = new URL(article.source.url);
    assert.equal(url.protocol, 'https:');
    assert.ok(['www.epa.gov', 'marinedebris.noaa.gov'].includes(url.hostname));
  }
});

test('free story covers reuse the matching comic illustrations with accessible descriptions', async () => {
  const expectedCovers = {
    'bag-comeback': './images/bag-2.jpg',
    'leftover-remix': './images/lunch-2.jpg',
    'little-cleanup': './images/litter-2.jpg',
  };
  assert.equal(articles.length, Object.keys(expectedCovers).length);
  for (const article of articles) {
    assert.equal(article.cover.image, expectedCovers[article.id]);
    assert.ok(comics.some(comic => comic.panels[1].image === article.cover.image));
    assert.ok(article.cover.alt.length > 20);
    const bytes = await readFile(new URL(`../public/${article.cover.image.slice(2)}`, import.meta.url));
    assert.equal(bytes.readUInt16BE(0), 0xffd8);
  }
});

test('every comic has three distinct local pictures with descriptive alternative text', async () => {
  const pictures = comics.flatMap(comic => comic.panels.map(panel => panel.image));
  assert.equal(comics.length, 6);
  assert.equal(pictures.length, 18);
  assert.equal(new Set(pictures).size, 18);
  for (const comic of comics) {
    assert.equal(comic.panels.length, 3);
    for (const panel of comic.panels) {
      assert.match(panel.image, /^\.\/images\/[a-z]+-[1-3]\.(jpg|svg)$/);
      assert.ok(panel.alt.length > 20);
      const bytes = await readFile(new URL(`../public/${panel.image.slice(2)}`, import.meta.url));
      if (panel.image.endsWith('.svg')) {
        assert.match(bytes.toString(), /<svg\b/);
        assert.doesNotMatch(bytes.toString(), /<script|<foreignObject|\bon\w+\s*=|(?:href|src)\s*=\s*["'](?:https?:|data:|\/\/)/i);
      } else assert.equal(bytes.readUInt16BE(0), 0xffd8);
      assert.ok(bytes.length < 250000);
    }
  }
});

test('eco comics are unique, affordable with earned leaves, and source-linked', () => {
  assert.equal(new Set(comics.map(comic => comic.id)).size, comics.length);
  for (const comic of comics) {
    assert.ok(Number.isInteger(comic.price) && comic.price > 0 && comic.price <= 10);
    assert.ok(comic.title.length > 0 && comic.teaser.length > 0 && comic.action.length > 0);
    assert.ok(comic.panels.length >= 3);
    for (const panel of comic.panels) assert.ok(panel.title.length > 0 && panel.text.length > 0);
    const url = new URL(comic.source.url);
    assert.equal(url.protocol, 'https:');
    assert.ok(['www.epa.gov', 'marinedebris.noaa.gov', '19january2017snapshot.epa.gov'].includes(url.hostname));
  }
});

import { emptyState, exportSave, parseSave } from '../public/storage.js';
import { localDateKey, recordProgress, weeklyProgress } from '../public/goals.js';

const storageKey = 'de-pollution-v1';
const saveEnvelope = state => JSON.stringify({ format: 'de-pollution-save', state });

function mockStorage(t, storage) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
}

function memoryStorage(t) {
  const memory = new Map();
  mockStorage(t, {
    getItem: key => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, value),
  });
  return memory;
}

function inTimezone(zone, action) {
  const original = process.env.TZ;
  process.env.TZ = zone;
  try {
    action();
  } finally {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  }
}

test('version 3 defaults are complete and independent', t => {
  memoryStorage(t);
  const expected = {
    version: 3, goal: null, privacyStrikes: 0, shopUnlocked: false, leaves: 0, ownedComics: [],
    activities: [], completedGoals: [], goalArchived: false,
    preferences: { largeText: false, highContrast: false }, tourDismissed: false,
  };
  assert.deepEqual(emptyState(), expected);
  assert.deepEqual(loadState(), { state: expected, available: true });
  const changed = emptyState();
  changed.activities.push({ date: '2026-12-01', kind: 'litter', amount: 1 });
  changed.completedGoals.push({ kind: 'food', target: 1, date: null });
  changed.ownedComics.push(comics[0].id);
  changed.preferences.largeText = true;
  assert.deepEqual(emptyState(), expected);
});

test('persistence and exports canonicalize every nested object and retain all version 3 fields', t => {
  const memory = memoryStorage(t);
  const secret = 'must not persist';
  const dirty = {
    ...emptyState(), goal: { ...goal, completed: 10, title: secret, chat: secret },
    privacyStrikes: 2, leaves: 7, shopUnlocked: true, goalArchived: true,
    ownedComics: [comics[0].id, 'not-a-comic', comics[0].id],
    activities: [
      { date: '2026-12-05', kind: 'litter', amount: 10, chat: secret },
      { date: '2026-12-05', kind: 'electricity', amount: 0.1, secret },
      { date: '2026-12-05', kind: 'electricity', amount: 0.2 },
    ],
    completedGoals: [{ kind: 'litter', target: 10, date: '2026-12-05', description: secret }],
    preferences: { largeText: true, highContrast: true, secret }, tourDismissed: true, chat: secret,
  };
  const expected = {
    ...emptyState(), goal: { ...goal, completed: 10 }, privacyStrikes: 2, leaves: 7, shopUnlocked: true,
    goalArchived: true, ownedComics: [comics[0].id],
    activities: [
      { date: '2026-12-05', kind: 'litter', amount: 10 },
      { date: '2026-12-05', kind: 'electricity', amount: 0.3 },
    ],
    completedGoals: [{ kind: 'litter', target: 10, date: '2026-12-05' }],
    preferences: { largeText: true, highContrast: true }, tourDismissed: true,
  };
  assert.equal(saveState(dirty), true);
  assert.deepEqual(loadState().state, expected);
  assert.deepEqual(JSON.parse(memory.get(storageKey)), expected);
  assert.equal(memory.get(storageKey).includes(secret), false);
  const exported = exportSave(dirty);
  assert.equal(exported.includes(secret), false);
  assert.deepEqual(JSON.parse(exported), { format: 'de-pollution-save', state: expected });
  assert.deepEqual(parseSave(exported, emptyState()), expected);
  const { chat, ...nestedExtras } = dirty;
  nestedExtras.ownedComics = [comics[0].id];
  assert.deepEqual(parseSave(saveEnvelope(nestedExtras), emptyState()), expected);
  assert.equal(dirty.goal.title, secret);
});

test('clearing a goal preserves history, privacy, unlocks, leaves, and preferences', t => {
  memoryStorage(t);
  const state = recordProgress({ ...emptyState(), goal, privacyStrikes: 2, leaves: 4,
    ownedComics: [comics[0].id], preferences: { largeText: true, highContrast: true }, tourDismissed: true,
  }, 10, new Date(2026, 11, 5));
  const before = structuredClone(state);
  assert.equal(removeGoal(state), true);
  assert.deepEqual(loadState().state, { ...state, goal: null, goalArchived: false });
  assert.deepEqual(state, before);
  assert.deepEqual(parseSave(exportSave(loadState().state), emptyState()), loadState().state);
});

test('version 1 and 2 migration archives a completed goal once without invented dates, activity, or rewards', t => {
  const memory = memoryStorage(t);
  for (const version of [1, 2]) {
    const legacy = { version, goal: { ...goal, completed: 10, note: 'discard' }, privacyStrikes: 2,
      shopUnlocked: false, leaves: 7, ownedComics: [comics[0].id],
    };
    memory.set(storageKey, JSON.stringify(legacy));
    const expected = { ...emptyState(), goal: { ...goal, completed: 10 }, privacyStrikes: 2,
      leaves: 7, ownedComics: [comics[0].id], shopUnlocked: true, goalArchived: true,
      completedGoals: [{ kind: 'litter', target: 10, date: null }],
    };
    assert.deepEqual(loadState().state, expected);
    assert.deepEqual(loadState().state, expected);
    assert.deepEqual(parseSave(saveEnvelope(legacy), emptyState()), expected);
    assert.equal(saveState(loadState().state), true);
    assert.deepEqual(loadState().state, expected);
    assert.equal(saveState(loadState().state), true);
    assert.deepEqual(loadState().state, expected);
    assert.equal(recordProgress(expected, 1), null);

    memory.set(storageKey, JSON.stringify({ ...legacy, goal: { ...goal, completed: 4 } }));
    assert.deepEqual(loadState().state, { ...emptyState(), goal: { ...goal, completed: 4 },
      privacyStrikes: 2, leaves: 7, ownedComics: [comics[0].id],
    });
  }
  const minimalLegacy = { version: 1, goal, privacyStrikes: 0 };
  memory.set(storageKey, JSON.stringify(minimalLegacy));
  assert.deepEqual(loadState().state, { ...emptyState(), goal });
  assert.deepEqual(parseSave(saveEnvelope(minimalLegacy), emptyState()), { ...emptyState(), goal });
});

test('local loading stays forgiving while retaining only valid canonical fields', t => {
  const memory = memoryStorage(t);
  memory.set(storageKey, JSON.stringify({ version: 3, goal: { ...goal, target: '10' }, privacyStrikes: 5,
    leaves: -3, ownedComics: ['not-a-comic'], goalArchived: true,
    activities: [null, { date: '2026-02-30', kind: 'food', amount: 1 }],
    completedGoals: [{ kind: 'unknown', target: 1, date: null }],
    preferences: { largeText: 'true', highContrast: true }, tourDismissed: 'true',
  }));
  assert.deepEqual(loadState(), { available: true, state: { ...emptyState(), privacyStrikes: 2,
    preferences: { largeText: false, highContrast: true },
  } });
  memory.set(storageKey, JSON.stringify({ version: 99, goal }));
  assert.deepEqual(loadState(), { available: true, state: emptyState() });
  memory.set(storageKey, '{broken');
  assert.deepEqual(loadState(), { available: false, state: emptyState() });
});

test('recorded progress is pure, aggregates actual quantities, and archives and rewards only once', () => {
  const now = new Date(2026, 11, 5, 15);
  const state = { ...emptyState(), goal: Object.freeze({ ...goal }), leaves: 4 };
  Object.freeze(state.activities);
  Object.freeze(state.completedGoals);
  Object.freeze(state);
  const first = recordProgress(state, 2, now);
  assert.equal(state.goal.completed, 0);
  assert.deepEqual(state.activities, []);
  assert.equal(first.goal.completed, 2);
  assert.equal(first.leaves, 6);
  assert.equal(first.shopUnlocked, false);
  assert.equal(first.goalArchived, false);
  const second = recordProgress(first, 3, now);
  assert.deepEqual(second.activities, [{ date: '2026-12-05', kind: 'litter', amount: 5 }]);
  const complete = recordProgress(second, 5, now);
  assert.equal(complete.leaves, 14);
  assert.equal(complete.shopUnlocked, true);
  assert.equal(complete.goalArchived, true);
  assert.deepEqual(complete.completedGoals, [{ kind: 'litter', target: 10, date: '2026-12-05' }]);
  assert.deepEqual(complete.activities, [{ date: '2026-12-05', kind: 'litter', amount: 10 }]);
  const snapshot = structuredClone(complete);
  for (const amount of [0, 1, 10, -1]) assert.equal(recordProgress(complete, amount, now), null);
  assert.deepEqual(complete, snapshot);
  assert.equal(recordProgress({ ...complete, goalArchived: false }, 1, now), null);

  const replanted = recordProgress({ ...complete, goal, goalArchived: false }, 10, now);
  assert.equal(replanted.completedGoals.length, 2);
  assert.equal(replanted.leaves, 24);
  assert.equal(replanted.activities[0].amount, 20);
  const nextKind = recordProgress({ ...replanted, goal: { kind: 'food', target: 3, completed: 0 }, goalArchived: false }, 1, now);
  assert.equal(nextKind.shopUnlocked, true);
  assert.equal(nextKind.goalArchived, false);
  assert.deepEqual(nextKind.activities, [
    { date: '2026-12-05', kind: 'litter', amount: 20 },
    { date: '2026-12-05', kind: 'food', amount: 1 },
  ]);
});

test('progress rejects invalid quantities and inactive goals without changing state', () => {
  const state = { ...emptyState(), goal };
  const before = structuredClone(state);
  for (const quantity of [-1, 0, 0.00000001, 1.5, 11, Infinity, NaN, '1', null, Symbol('invalid')]) {
    assert.equal(recordProgress(state, quantity), null);
  }
  assert.equal(recordProgress(emptyState(), 1), null);
  assert.equal(recordProgress(null, 1), null);
  assert.equal(recordProgress({ ...state, goalArchived: true }, 1), null);
  assert.equal(recordProgress(state, 1, new Date(NaN)), null);
  assert.deepEqual(state, before);
});

test('electricity progress keeps decimal activity and rewards exact across local days', () => {
  let state = { ...emptyState(), goal: { kind: 'electricity', target: 0.3, completed: 0 } };
  const firstDay = new Date(2026, 11, 31, 23, 59);
  state = recordProgress(state, 0.1, firstDay);
  state = recordProgress(state, 0.1, firstDay);
  state = recordProgress(state, 0.1, new Date(2027, 0, 1));
  assert.equal(state.goal.completed, 0.3);
  assert.equal(state.leaves, 10);
  assert.deepEqual(state.activities, [
    { date: '2026-12-31', kind: 'electricity', amount: 0.2 },
    { date: '2027-01-01', kind: 'electricity', amount: 0.1 },
  ]);
  assert.deepEqual(state.completedGoals, [{ kind: 'electricity', target: 0.3, date: '2027-01-01' }]);
  assert.deepEqual(parseSave(exportSave(state), emptyState()), state);
});

test('weekly progress returns seven local days, separates units, and ignores activity outside the week', () => {
  const state = { ...emptyState(), activities: [
    { date: '2026-12-27', kind: 'litter', amount: 999 },
    { date: '2026-12-28', kind: 'litter', amount: 2 },
    { date: '2026-12-28', kind: 'food', amount: 3 },
    { date: '2027-01-01', kind: 'materials', amount: 4 },
    { date: '2027-01-03', kind: 'electricity', amount: 0.1 },
    { date: '2027-01-03', kind: 'electricity', amount: 0.2 },
    { date: '2027-01-03', kind: 'prevention', amount: 5 },
    { date: '2027-01-04', kind: 'food', amount: 999 },
  ] };
  const before = structuredClone(state);
  const zero = { litter: 0, materials: 0, food: 0, electricity: 0, prevention: 0 };
  const week = weeklyProgress(state, new Date(2027, 0, 3, 0, 1));
  assert.deepEqual(week, [
    { date: '2026-12-28', totals: { ...zero, litter: 2, food: 3 } },
    { date: '2026-12-29', totals: { ...zero } },
    { date: '2026-12-30', totals: { ...zero } },
    { date: '2026-12-31', totals: { ...zero } },
    { date: '2027-01-01', totals: { ...zero, materials: 4 } },
    { date: '2027-01-02', totals: { ...zero } },
    { date: '2027-01-03', totals: { ...zero, electricity: 0.3, prevention: 5 } },
  ]);
  assert.deepEqual(state, before);
  week[1].totals.litter = 20;
  assert.deepEqual(week[2].totals, zero);
  assert.equal(weeklyProgress(emptyState()).length, 7);
});

test('date helpers use local dates and cross leap months, year boundaries, and both DST changes', () => {
  inTimezone('America/New_York', () => {
    const now = new Date('2027-01-01T02:00:00Z');
    assert.equal(localDateKey(now), '2026-12-31');
    assert.equal(recordProgress({ ...emptyState(), goal }, 1, now).activities[0].date, '2026-12-31');
    assert.deepEqual(weeklyProgress(emptyState(), new Date(2026, 2, 12, 0, 30)).map(day => day.date),
      ['2026-03-06', '2026-03-07', '2026-03-08', '2026-03-09', '2026-03-10', '2026-03-11', '2026-03-12']);
    assert.deepEqual(weeklyProgress(emptyState(), new Date(2026, 10, 5, 23, 30)).map(day => day.date),
      ['2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05']);
    assert.deepEqual(weeklyProgress(emptyState(), new Date(2024, 2, 1)).map(day => day.date),
      ['2024-02-24', '2024-02-25', '2024-02-26', '2024-02-27', '2024-02-28', '2024-02-29', '2024-03-01']);
    assert.equal(localDateKey(), localDateKey(new Date()));
  });
  inTimezone('Pacific/Auckland', () => {
    assert.equal(localDateKey(new Date('2026-12-31T12:00:00Z')), '2027-01-01');
  });
});

test('restore roundtrips history without browser access and merges privacy strikes using max', t => {
  mockStorage(t, {
    getItem() { assert.fail('parseSave must not read browser storage'); },
    setItem() { assert.fail('parseSave must not write browser storage'); },
  });
  for (const currentStrikes of [0, 1, 2]) {
    for (const importedStrikes of [0, 1, 2]) {
      const current = { ...emptyState(), goal, privacyStrikes: currentStrikes, leaves: 9 };
      const imported = { ...emptyState(), privacyStrikes: importedStrikes, leaves: 3,
        shopUnlocked: true, completedGoals: [{ kind: 'food', target: 3, date: null }],
        activities: [{ date: '2024-02-29', kind: 'food', amount: 3 }],
        preferences: { largeText: true, highContrast: false }, tourDismissed: true,
      };
      const before = structuredClone(current);
      assert.deepEqual(parseSave(exportSave(imported), current), { ...imported, privacyStrikes: Math.max(currentStrikes, importedStrikes) });
      assert.deepEqual(current, before);
    }
  }
});

test('restore strictly rejects invalid envelopes, future schemas, and missing mandatory fields', () => {
  const current = { ...emptyState(), goal, privacyStrikes: 2 };
  const before = structuredClone(current);
  for (const text of [null, 42, '', '{broken', 'null', '[]', '{}', JSON.stringify(current),
    JSON.stringify({ format: 'wrong', state: current }),
    JSON.stringify({ format: 'de-pollution-save', state: current, secret: 'discard' }),
    saveEnvelope(null), saveEnvelope([]), saveEnvelope({ ...current, chat: 'discard' }),
  ]) assert.throws(() => parseSave(text, current), { message: 'Invalid save file.' });
  for (const version of [0, -1, 4, 99, '3', null]) {
    assert.throws(() => parseSave(saveEnvelope({ ...current, version }), current), { message: 'Unsupported save version.' });
  }
  for (const [version, fields] of [
    [1, ['goal', 'privacyStrikes']],
    [2, ['goal', 'privacyStrikes', 'shopUnlocked', 'leaves', 'ownedComics']],
    [3, Object.keys(emptyState()).filter(key => key !== 'version')],
  ]) {
    for (const field of fields) {
      const missing = { ...emptyState(), version };
      delete missing[field];
      assert.throws(() => parseSave(saveEnvelope(missing), current), { message: 'Invalid save file.' });
    }
  }
  assert.throws(() => parseSave(saveEnvelope({ goal: null, privacyStrikes: 0 }), current), Error);
  assert.deepEqual(current, before);
});

test('restore validates every supplied nested field, numeric range, precision, comic ID, and real date', () => {
  const baseline = emptyState();
  const invalidStates = [
    ...[false, [], 'litter', { ...goal, kind: '__proto__' }, { ...goal, target: 10001 },
      { ...goal, target: '10' }, { ...goal, target: 1.5 }, { ...goal, completed: -1 },
      { ...goal, completed: 11 }, { ...goal, completed: '0' }, { kind: 'litter', target: 10 },
    ].map(value => ({ goal: value })),
    ...[-1, 3, 0.5, '2', null].map(value => ({ privacyStrikes: value })),
    ...[-1, 0.5, Number.MAX_SAFE_INTEGER + 1, '1', null].map(value => ({ leaves: value })),
    ...['shopUnlocked', 'goalArchived', 'tourDismissed'].flatMap(key => [null, 1, 'false'].map(value => ({ [key]: value }))),
    ...[null, {}, 'bag-comeback-comic', [null], ['not-a-comic']].map(value => ({ ownedComics: value })),
    ...[null, {}, 'activities', [null], [[]], [{ date: '2026-12-05', kind: 'food' }]].map(value => ({ activities: value })),
    ...['2026-02-29', '2024-02-30', '2026-04-31', '2026-00-01', '2026-13-01', '2026-12-00', '26-12-05',
      '2026-1-05', '2026-12-05T00:00:00Z', 'bogus', null,
    ].map(date => ({ activities: [{ date, kind: 'litter', amount: 1 }] })),
    ...[-1, 0, 1.5, 1e100, '1', null].map(amount => ({ activities: [{ date: '2026-12-05', kind: 'litter', amount }] })),
    { activities: [{ date: '2026-12-05', kind: 'unknown', amount: 1 }] },
    { activities: [{ date: '2026-12-05', kind: 'electricity', amount: 0.15 }] },
    { activities: Array.from({ length: 2 }, () => ({ date: '2026-12-05', kind: 'litter', amount: Math.floor(Number.MAX_SAFE_INTEGER / 10) })) },
    ...[null, {}, [null], [[]], [{ kind: 'food', target: 1 }], [{ kind: 'food', target: 0, date: null }],
      [{ kind: 'food', target: '1', date: null }], [{ kind: 'food', target: 1, date: '2026-02-29' }],
      [{ kind: 'unknown', target: 1, date: null }],
    ].map(value => ({ completedGoals: value })),
    ...[null, [], {}, { largeText: true }, { largeText: false, highContrast: 'true' },
      { largeText: 0, highContrast: false },
    ].map(value => ({ preferences: value })),
  ];
  for (const patch of invalidStates) {
    for (const version of [1, 2, 3]) {
      assert.throws(() => parseSave(saveEnvelope({ ...baseline, version, ...patch }), baseline), { message: 'Invalid save file.' });
    }
  }
  const overflow = saveEnvelope({ ...baseline, leaves: 123 }).replace('"leaves":123', '"leaves":1e309');
  assert.throws(() => parseSave(overflow, baseline), { message: 'Invalid save file.' });
});

test('restore rejects inconsistent archived goals but keeps distinct identical completed trees', () => {
  const completion = { kind: 'litter', target: 10, date: null };
  for (const patch of [
    { goal: null, completedGoals: [completion] },
    { goal, completedGoals: [completion] },
    { goal: { ...goal, completed: 10 }, completedGoals: [] },
    { goal: { ...goal, completed: 10 }, completedGoals: [{ ...completion, kind: 'food' }] },
    { goal: { ...goal, completed: 10 }, completedGoals: [{ ...completion, target: 5 }] },
  ]) {
    assert.throws(() => parseSave(saveEnvelope({ ...emptyState(), ...patch, goalArchived: true }), emptyState()), { message: 'Invalid save file.' });
  }
  const complete = { ...emptyState(), goal: { ...goal, completed: 10 }, goalArchived: true,
    completedGoals: [completion, completion], shopUnlocked: true,
  };
  assert.deepEqual(parseSave(saveEnvelope(complete), emptyState()), complete);
  assert.throws(() => parseSave(saveEnvelope({ ...complete, goalArchived: false }), emptyState()), { message: 'Invalid save file.' });
  assert.throws(() => parseSave(saveEnvelope({ ...emptyState(), goal: { kind: 'litter', target: 1, completed: 0.99999999 } }), emptyState()), { message: 'Invalid save file.' });
});

test('restore enforces a 2 MiB UTF-8 limit including whitespace and multibyte data', () => {
  const limit = 2 * 1024 * 1024;
  const text = exportSave(emptyState());
  assert.deepEqual(parseSave(text.padEnd(limit, ' '), emptyState()), emptyState());
  assert.throws(() => parseSave(text.padEnd(limit + 1, ' '), emptyState()), { message: 'Save file is too large.' });
  const multibyte = saveEnvelope({ ...emptyState(), preferences: { largeText: false, highContrast: false, note: 'é'.repeat(limit / 2) } });
  assert.ok(multibyte.length < limit);
  assert.throws(() => parseSave(multibyte, emptyState()), { message: 'Save file is too large.' });
});

test('blocked storage reports failures and a parsed restore leaves current state intact if saving fails', t => {
  const current = { ...emptyState(), goal, privacyStrikes: 2, leaves: 7 };
  const before = structuredClone(current);
  const stored = JSON.stringify(current);
  let writes = 0;
  mockStorage(t, {
    getItem: () => stored,
    setItem() { writes++; throw new Error('Disabled'); },
  });
  const restored = parseSave(exportSave({ ...emptyState(), leaves: 1 }), current);
  assert.equal(writes, 0);
  assert.equal(restored.privacyStrikes, 2);
  assert.equal(saveState(restored), false);
  assert.equal(removeGoal(current), false);
  assert.deepEqual(current, before);
  assert.deepEqual(loadState().state, before);
  assert.equal(writes, 2);
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('Disabled'); } });
  assert.deepEqual(loadState(), { state: emptyState(), available: false });
  assert.equal(saveState(current), false);
  assert.deepEqual(parseSave(exportSave(current), emptyState()), current);
});
