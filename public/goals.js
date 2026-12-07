export const goalTypes = {
  litter: { label: 'Collect litter', unit: 'items', singular: 'item', verb: 'collected', step: 1, hint: 'Count ordinary, safe litter items collected with an adult. Leave sharp or unknown objects alone.' },
  materials: { label: 'Reuse materials', unit: 'reuses', singular: 'reuse', verb: 'reused', step: 1, hint: 'Count times you reuse something, like bringing a reusable bag. Check local rules before recycling plastic bags.' },
  food: { label: 'Save food', unit: 'portions', singular: 'portion', verb: 'saved', step: 1, hint: 'Count edible portions you actually use instead of wasting. Ask an adult about storage and food safety.' },
  electricity: { label: 'Save electricity', unit: 'kWh', singular: 'kWh', verb: 'saved', step: 0.1, hint: 'Only log savings measured against a clear baseline. Never switch off equipment needed for health or safety.' },
  prevention: { label: 'Prevent litter', unit: 'items', singular: 'item', verb: 'avoided', step: 1, hint: 'Count single-use items avoided, such as refusing an unneeded bag. This is not a measurement of total pollution prevented.' },
};

export const sampleGoals = [
  { kind: 'litter', target: 10, title: 'Collect 10 litter items', description: 'A small, adult-supervised cleanup.' },
  { kind: 'materials', target: 5, title: 'Reuse a bag 5 times', description: 'Give something you have another turn.' },
  { kind: 'food', target: 3, title: 'Save 3 food portions', description: 'Plan a meal around food you have.' },
];

export function validGoal(goal) {
  if (!goal || !Object.hasOwn(goalTypes, goal.kind)) return false;
  const step = goalTypes[goal.kind].step;
  return Number.isFinite(goal.target) && goal.target >= step && goal.target <= 10000
    && Number.isFinite(goal.completed) && goal.completed >= 0 && goal.completed <= goal.target
    && Math.abs(goal.target / step - Math.round(goal.target / step)) < 0.000001
    && Math.abs(goal.completed / step - Math.round(goal.completed / step)) < 0.000001;
}

export function progress(goal) {
  if (!validGoal(goal)) return 0;
  return Math.min(100, Math.floor(goal.completed / goal.target * 100 + 0.000001));
}

export function treeStage(goal) {
  return Math.floor(progress(goal) / 20);
}

export function leavesForProgress(before, after) {
  const start = Number.isFinite(before) ? Math.min(100, Math.max(0, Math.floor(before))) : 0;
  const end = Number.isFinite(after) ? Math.min(100, Math.max(0, Math.floor(after))) : 0;
  return Math.max(0, Math.floor(end / 10) - Math.floor(start / 10));
}

export function addProgress(goal, quantity) {
  if (!validGoal(goal) || !Number.isFinite(quantity) || quantity <= 0) return null;
  const updated = { ...goal, completed: Math.round((goal.completed + quantity) * 10) / 10 };
  const step = goalTypes[goal.kind].step;
  if (Math.abs(quantity / step - Math.round(quantity / step)) > 0.000001) return null;
  return validGoal(updated) ? updated : null;
}

export function localDateKey(date = new Date()) {
  if (!(date instanceof Date) || !Number.isFinite(date.getTime()) || date.getFullYear() < 0 || date.getFullYear() > 9999) {
    throw new Error('Invalid date.');
  }
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function recordProgress(state, quantity, now = new Date()) {
  if (!state || state.goalArchived || !validGoal(state.goal) || state.goal.completed === state.goal.target) return null;
  const updated = addProgress(state.goal, quantity);
  if (!updated) return null;
  const amount = Math.round(quantity * 10) / 10;
  if (amount <= 0 || updated.completed <= state.goal.completed) return null;
  let date;
  try {
    date = localDateKey(now);
  } catch {
    return null;
  }
  const activities = state.activities ?? [];
  const existing = activities.find(entry => entry.date === date && entry.kind === updated.kind);
  const total = Math.round(((existing?.amount ?? 0) + amount) * 10) / 10;
  const leaves = (state.leaves ?? 0) + leavesForProgress(progress(state.goal), progress(updated));
  if (!Number.isSafeInteger(leaves) || leaves < 0 || !Number.isFinite(total) || total > Math.floor(Number.MAX_SAFE_INTEGER / 10)) return null;
  const activity = { date, kind: updated.kind, amount: total };
  const complete = updated.completed === updated.target;
  const completedGoals = state.completedGoals ?? [];
  return {
    ...state,
    goal: { kind: updated.kind, target: updated.target, completed: updated.completed },
    leaves,
    activities: existing ? activities.map(entry => entry === existing ? activity : entry) : [...activities, activity],
    completedGoals: complete ? [...completedGoals, { kind: updated.kind, target: updated.target, date }] : completedGoals,
    goalArchived: complete,
    shopUnlocked: state.shopUnlocked === true || complete || completedGoals.length > 0,
  };
}

export function weeklyProgress(state, now = new Date()) {
  localDateKey(now);
  const day = new Date(now.getTime());
  // Walk local calendar days at noon, not 24-hour intervals across DST.
  day.setHours(12, 0, 0, 0);
  day.setDate(day.getDate() - 6);
  const days = [];
  for (let index = 0; index < 7; index++) {
    days.push({ date: localDateKey(day), totals: { litter: 0, materials: 0, food: 0, electricity: 0, prevention: 0 } });
    day.setDate(day.getDate() + 1);
  }
  const byDate = new Map(days.map(entry => [entry.date, entry.totals]));
  for (const activity of state?.activities ?? []) {
    const totals = byDate.get(activity.date);
    if (totals && Object.hasOwn(totals, activity.kind) && Number.isFinite(activity.amount) && activity.amount > 0) {
      totals[activity.kind] = Math.round((totals[activity.kind] + activity.amount) * 10) / 10;
    }
  }
  return days;
}
