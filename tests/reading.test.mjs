import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const source = (await readFile(new URL('../public/reading.js', import.meta.url), 'utf8')).replaceAll('export function ', 'function ');
const englishVoice = { lang: 'en-US', localService: true };

function setup({ voices = [englishVoice], supported = true } = {}) {
  const nodes = [];
  const listeners = {};
  const spoken = [];
  let cancellations = 0;
  const speechSynthesis = {
    getVoices: () => voices,
    addEventListener: (name, callback) => { listeners[name] = callback; },
    cancel: () => { cancellations++; },
    speak: utterance => { spoken.push(utterance); },
  };
  const window = { addEventListener: (name, callback) => { listeners[name] = callback; } };
  class Utterance { constructor(text) { this.text = text; } }
  if (supported) Object.assign(window, { speechSynthesis, SpeechSynthesisUtterance: Utterance });
  const document = {
    createElement: tag => {
      const node = {
        tag, dataset: {}, children: [], events: {}, disabled: false, textContent: '',
        setAttribute() {},
        addEventListener(name, callback) { this.events[name] = callback; },
        append(...children) { this.children.push(...children); children.forEach(child => { child.parentElement = this; }); },
        querySelector(selector) { return this.children.find(child => `.${child.className}` === selector); },
        click() { if (!this.disabled) this.events.click?.(); },
      };
      nodes.push(node);
      return node;
    },
    querySelectorAll: () => nodes.filter(node => Object.hasOwn(node.dataset, 'readAloud')),
  };
  const api = runInNewContext(`${source}\n({readAloudControls, stopReading})`, { window, document, speechSynthesis, SpeechSynthesisUtterance: Utterance });
  return { ...api, spoken, listeners, cancellations: () => cancellations, setVoices: value => { voices = value; } };
}

test('reading requires a local English voice and does not choose a remote voice', () => {
  for (const options of [{ supported: false }, { voices: [] }, { voices: [{ lang: 'en-US', localService: false }] }, { voices: [{ lang: 'fr-FR', localService: true }] }]) {
    const app = setup(options);
    const [listen, stop, status] = app.readAloudControls(['A safe story.']).children;
    assert.equal(listen.disabled, true);
    assert.equal(stop.disabled, true);
    assert.match(status.textContent, /needs an English voice/);
    listen.click();
    assert.equal(app.spoken.length, 0);
  }
});

test('voices arriving later enable reading without a reload', () => {
  const app = setup({ voices: [] });
  const [listen, , status] = app.readAloudControls(['Hello.']).children;
  app.setVoices([englishVoice]);
  app.listeners.voiceschanged();
  assert.equal(listen.disabled, false);
  assert.match(status.textContent, /not AI/);
});

test('read-aloud speaks sentences in order and restores controls at the end', () => {
  const app = setup();
  const [listen, stop, status] = app.readAloudControls(['Your bag.', 'Use it again! Ready?', 'Ask an adult']).children;
  listen.click();
  assert.equal(listen.disabled, true);
  assert.equal(stop.disabled, false);
  for (const expected of ['Your bag.', 'Use it again!', 'Ready?', 'Ask an adult']) {
    const utterance = app.spoken.at(-1);
    assert.equal(utterance.text, expected);
    assert.equal(utterance.voice.localService, true);
    utterance.onend();
  }
  assert.equal(app.spoken.length, 4);
  assert.equal(listen.disabled, false);
  assert.equal(stop.disabled, true);
  assert.equal(status.textContent, 'Finished reading.');
});

test('stopping, changing panels and leaving the page cancel speech without resuming stale callbacks', () => {
  const app = setup();
  const [listen, stop, status] = app.readAloudControls(['One. Two.']).children;
  listen.click();
  const old = app.spoken[0];
  stop.click();
  old.onend();
  assert.equal(app.spoken.length, 1);
  assert.equal(status.textContent, 'Reading stopped.');
  listen.click();
  app.stopReading();
  app.spoken.at(-1).onend();
  assert.equal(app.spoken.length, 2);
  listen.click();
  app.listeners.pagehide();
  app.spoken.at(-1).onend();
  assert.equal(app.spoken.length, 3);
  assert.equal(stop.disabled, true);
  assert.ok(app.cancellations() >= 3);
});

test('reading keeps decimal facts together rather than splitting them into different sentences', () => {
  const app = setup();
  const [listen] = app.readAloudControls(['EPA reports 8.7% in 2018. That is not all ocean litter.']).children;
  listen.click();
  assert.equal(app.spoken[0].text, 'EPA reports 8.7% in 2018.');
  app.spoken[0].onend();
  assert.equal(app.spoken[1].text, 'That is not all ocean litter.');
});

test('device voice errors are shown honestly and allow a retry', () => {
  const app = setup();
  const [listen, stop, status] = app.readAloudControls(['A story.']).children;
  listen.click();
  app.spoken[0].onerror();
  assert.match(status.textContent, /could not read/);
  assert.equal(listen.disabled, false);
  assert.equal(stop.disabled, true);
});
