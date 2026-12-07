import { goalTypes, validGoal } from './goals.js';
import { comics } from './articles.js';

const KEY = 'de-pollution-v1';
const SAVE_FORMAT = 'de-pollution-save';
const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
const MAX_AMOUNT = Math.floor(Number.MAX_SAFE_INTEGER / 10);
const comicIds = new Set(comics.map(comic => comic.id));
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const roundAmount = value => Math.round(value * 10) / 10;
const cleanLeaves = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
const cleanPrivacy = value => Number.isInteger(value) ? Math.min(2, Math.max(0, value)) : 0;
const cleanComics = value => Array.isArray(value) ? [...new Set(value.filter(id => comicIds.has(id)))] : [];

export function emptyState() {
  return {
    version: 3,
    goal: null,
    privacyStrikes: 0,
    shopUnlocked: false,
    leaves: 0,
    ownedComics: [],
    activities: [],
    completedGoals: [],
    goalArchived: false,
    preferences: { largeText: false, highContrast: false },
    tourDismissed: false,
  };
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validAmount(kind, amount) {
  if (typeof kind !== 'string' || !Object.hasOwn(goalTypes, kind)) return false;
  const step = goalTypes[kind].step;
  return Number.isFinite(amount) && amount >= step && amount <= MAX_AMOUNT
    && Math.abs(amount / step - Math.round(amount / step)) < 0.000001;
}

function cleanGoal(value) {
  if (!isObject(value) || typeof value.kind !== 'string' || !validGoal(value)) return null;
  return { kind: value.kind, target: roundAmount(value.target), completed: roundAmount(value.completed) };
}

function validCompletion(value) {
  return isObject(value) && typeof value.kind === 'string'
    && validGoal({ kind: value.kind, target: value.target, completed: value.target })
    && (value.date === null || validDate(value.date));
}

function invalidSave() {
  throw new Error('Invalid save file.');
}

function cleanActivities(value, strict = false) {
  const entries = new Map();
  for (const activity of Array.isArray(value) ? value : []) {
    if (!isObject(activity) || !validDate(activity.date) || !validAmount(activity.kind, activity.amount)) {
      if (strict) invalidSave();
      continue;
    }
    const key = `${activity.date}/${activity.kind}`;
    const amount = roundAmount((entries.get(key)?.amount ?? 0) + roundAmount(activity.amount));
    if (!validAmount(activity.kind, amount)) {
      if (strict) invalidSave();
      continue;
    }
    entries.set(key, { date: activity.date, kind: activity.kind, amount });
  }
  return [...entries.values()];
}

function hasCurrentArchive(state) {
  return state.goal !== null && state.goal.completed === state.goal.target
    && state.completedGoals.some(entry => entry.kind === state.goal.kind && entry.target === state.goal.target);
}

function canonicalState(data) {
  const state = emptyState();
  if (!isObject(data)) return state;
  state.goal = cleanGoal(data.goal);
  state.privacyStrikes = cleanPrivacy(data.privacyStrikes);
  state.leaves = cleanLeaves(data.leaves);
  state.ownedComics = cleanComics(data.ownedComics);
  state.activities = cleanActivities(data.activities);
  state.completedGoals = Array.isArray(data.completedGoals)
    ? data.completedGoals.filter(validCompletion).map(entry => ({ kind: entry.kind, target: roundAmount(entry.target), date: entry.date }))
    : [];
  state.preferences = {
    largeText: isObject(data.preferences) && data.preferences.largeText === true,
    highContrast: isObject(data.preferences) && data.preferences.highContrast === true,
  };
  state.tourDismissed = data.tourDismissed === true;
  const complete = state.goal !== null && state.goal.completed === state.goal.target;
  if ((data.version === 1 || data.version === 2) && complete) {
    // Legacy progress has no trustworthy completion date or activity log.
    if (!state.completedGoals.some(entry => entry.kind === state.goal.kind && entry.target === state.goal.target && entry.date === null)) {
      state.completedGoals.push({ kind: state.goal.kind, target: state.goal.target, date: null });
    }
    state.goalArchived = true;
  } else {
    state.goalArchived = data.goalArchived === true && hasCurrentArchive(state);
  }
  state.shopUnlocked = data.shopUnlocked === true || complete || state.completedGoals.length > 0;
  return state;
}

function validateImport(data) {
  if (!isObject(data)) invalidSave();
  if (![1, 2, 3].includes(data.version)) throw new Error('Unsupported save version.');
  const fields = Object.keys(emptyState());
  if (Object.keys(data).some(key => !fields.includes(key))) invalidSave();
  const required = data.version === 1 ? ['version', 'goal', 'privacyStrikes']
    : data.version === 2 ? ['version', 'goal', 'privacyStrikes', 'shopUnlocked', 'leaves', 'ownedComics']
      : fields;
  if (required.some(key => !Object.hasOwn(data, key))) invalidSave();
  if (data.goal !== null && !cleanGoal(data.goal)) invalidSave();
  if (!Number.isInteger(data.privacyStrikes) || data.privacyStrikes < 0 || data.privacyStrikes > 2) invalidSave();
  for (const key of ['shopUnlocked', 'goalArchived', 'tourDismissed']) {
    if (Object.hasOwn(data, key) && typeof data[key] !== 'boolean') invalidSave();
  }
  if (Object.hasOwn(data, 'leaves') && (!Number.isSafeInteger(data.leaves) || data.leaves < 0)) invalidSave();
  if (Object.hasOwn(data, 'ownedComics') && (!Array.isArray(data.ownedComics) || data.ownedComics.some(id => !comicIds.has(id)))) invalidSave();
  if (Object.hasOwn(data, 'activities')) {
    if (!Array.isArray(data.activities)) invalidSave();
    cleanActivities(data.activities, true);
  }
  if (Object.hasOwn(data, 'completedGoals') && (!Array.isArray(data.completedGoals) || !data.completedGoals.every(validCompletion))) invalidSave();
  if (Object.hasOwn(data, 'preferences') && (!isObject(data.preferences)
    || typeof data.preferences.largeText !== 'boolean' || typeof data.preferences.highContrast !== 'boolean')) invalidSave();
  const goal = cleanGoal(data.goal);
  if (data.goalArchived === true && !hasCurrentArchive({ goal, completedGoals: data.completedGoals ?? [] })) invalidSave();
  if (data.version === 3 && goal !== null && goal.completed === goal.target && !data.goalArchived) invalidSave();
}

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { state: emptyState(), available: true };
    const data = JSON.parse(raw);
    const state = [1, 2, 3].includes(data?.version) ? canonicalState(data) : emptyState();
    return { state, available: true };
  } catch {
    return { state: emptyState(), available: false };
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(canonicalState(state)));
    return true;
  } catch {
    return false;
  }
}

export function removeGoal(state) {
  return saveState({ ...state, goal: null, goalArchived: false });
}

export function exportSave(state) {
  return JSON.stringify({ format: SAVE_FORMAT, state: canonicalState(state) });
}

export function parseSave(text, currentState) {
  if (typeof text !== 'string') invalidSave();
  if (text.length > MAX_IMPORT_BYTES || new TextEncoder().encode(text).length > MAX_IMPORT_BYTES) {
    throw new Error('Save file is too large.');
  }
  let envelope;
  try {
    envelope = JSON.parse(text);
  } catch {
    invalidSave();
  }
  if (!isObject(envelope) || envelope.format !== SAVE_FORMAT || !Object.hasOwn(envelope, 'state')
    || Object.keys(envelope).some(key => key !== 'format' && key !== 'state')) invalidSave();
  validateImport(envelope.state);
  const state = canonicalState(envelope.state);
  state.privacyStrikes = Math.max(state.privacyStrikes, cleanPrivacy(currentState?.privacyStrikes));
  return state;
}
