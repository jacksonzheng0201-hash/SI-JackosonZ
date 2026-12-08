import { goalTypes, sampleGoals, progress, treeStage, validGoal, recordProgress, weeklyProgress, localDateKey } from './goals.js';
import { articles, featuredArticle, comics } from './articles.js';
import { loadState, saveState, exportSave, parseSave } from './storage.js';
import { containsPersonalInformation, privacyMessage } from './privacy.js';
import { readAloudControls, stopReading } from './reading.js';

const $ = id => document.getElementById(id);
const loaded = loadState();
let state = loaded.state;
let savingWorks = loaded.available;
let busy = false;
let configChecked = false;
let selectedKind = 'litter';
const isGitHubPages = location.hostname.endsWith('.github.io');
const isHostedSite = !isGitHubPages && location.protocol === 'https:';
const aiPath = name => `${isHostedSite && location.hostname.endsWith('.qoder.website') ? '/functions/v1/app' : '/api'}/${name}`;
const stageNames = ['Planted', 'Sprout', 'Seedling', 'Sapling', 'Growing', 'Full bloom'];
const encouragement = [
  'Every big change starts with one small choice. You can take the first one today.',
  'Your goal is planted. Every small action from here is a real win.',
  'Your first sprout is here. Small steps really do add up.',
  'Look at that growth. Your steady choices are becoming a habit.',
  'You’re more than halfway there. Keep going—you’ve got this.',
  'Your tree is almost full bloom. One more small step will get you there.',
  'You did it. Your care and consistency turned a small goal into something beautiful.',
];

function showSaveStatus() {
  $('save-status').classList.toggle('error', !savingWorks);
  $('save-status').querySelector('span').textContent = savingWorks
    ? 'Saves in this browser only.'
    : 'Browser saving is unavailable. Keep this page open; progress may be lost on refresh.';
}

function persist() {
  const warnings = Math.max(state.privacyStrikes, loadState().state.privacyStrikes);
  if (warnings > state.privacyStrikes) {
    state.privacyStrikes = warnings;
    updateChatControls();
  }
  savingWorks = saveState(state);
  showSaveStatus();
}

function feedback(message, error = false) {
  $('goal-feedback').textContent = message;
  $('goal-feedback').classList.toggle('error', error);
}

function chatFeedback(message, locked = false) {
  $('chat-feedback').textContent = message;
  $('chat-feedback').hidden = !message;
  $('chat-feedback').classList.toggle('locked', locked);
}

function comicFeedback(message, error = false) {
  $('comic-feedback').textContent = message;
  $('comic-feedback').classList.toggle('error', error);
}

function updateChatControls() {
  const locked = state.privacyStrikes >= 2;
  $('question').disabled = locked || busy || isGitHubPages;
  $('ask-button').disabled = locked || busy || !state.goal || !$('question').value.trim() || !configChecked;
  $('ask-label').textContent = busy ? 'Thinking…' : locked ? 'AI closed' : isGitHubPages ? 'AI unavailable here' : 'Ask guide';
  $('char-count').textContent = `${$('question').value.length} / 600`;
  $('chat-form').setAttribute('aria-busy', String(busy));
  document.body.classList.toggle('busy', busy);
  document.querySelectorAll('[data-prompt]').forEach(button => { button.disabled = locked || busy || isGitHubPages; });
  $('change-goal').disabled = busy;
  $('new-goal').disabled = busy;
  $('import-save').disabled = busy;
  if ($('confirm-restore')) $('confirm-restore').disabled = busy;
  $('log-form').querySelectorAll('input, button').forEach(element => { element.disabled = busy; });
  if (locked) chatFeedback(privacyMessage(2), true);
}

function updateGoalInput() {
  selectedKind = $('goal-kind').value;
  const type = goalTypes[selectedKind];
  $('target-unit').textContent = type.unit;
  $('goal-hint').textContent = type.hint;
  $('goal-target').step = String(type.step);
  $('goal-target').min = String(type.step);
}

function renderGoal() {
  const goal = state.goal;
  const percent = progress(goal);
  const stage = treeStage(goal);
  const complete = Boolean(goal && percent === 100);
  if (complete && !state.shopUnlocked) { state.shopUnlocked = true; persist(); }
  $('goal-form').hidden = Boolean(goal);
  $('sample-section').hidden = Boolean(goal);
  $('log-form').hidden = !goal || complete;
  $('change-goal').hidden = !goal;
  $('complete-message').hidden = !complete;
  $('goal-form-title').textContent = goal ? 'Every little action counts' : 'Choose your small change';
  $('tree-picture').dataset.stage = goal ? String(stage) : 'preview';
  $('tree-picture').setAttribute('aria-label', goal ? `Your symbolic tree: ${stageNames[stage]}, ${percent} percent of your goal recorded` : 'Preview of the tree you can grow');
  $('stage-badge').textContent = goal ? `${stageNames[stage]} · ${stage}/5` : 'Ready to plant';
  $('garden-title').textContent = complete ? 'Look what your little steps grew.' : goal ? 'One little action at a time.' : 'A small start. A greener you.';
  $('landscape-caption').textContent = !goal ? 'Imagine what a little care can grow.' : complete ? 'A small promise, beautifully kept.' : stage === 0 ? 'Every growing story starts with a seed.' : 'A little progress is still progress.';
  $('uplift-note').textContent = encouragement[goal ? stage + 1 : 0];
  $('growth-progress').setAttribute('aria-valuenow', String(percent));
  $('growth-progress').setAttribute('aria-valuetext', `${percent}%`);
  $('growth-progress-fill').style.width = `${percent}%`;
  document.querySelectorAll('[data-milestone]').forEach(element => element.classList.toggle('reached', Boolean(goal && percent >= Number(element.dataset.milestone))));
  if (goal) {
    const type = goalTypes[goal.kind];
    $('goal-label').textContent = type.label;
    $('goal-count').textContent = `${goal.completed} of ${goal.target} ${type.unit} ${type.verb}`;
    $('log-unit').textContent = type.unit;
    $('log-amount').step = String(type.step);
    $('log-amount').min = String(type.step);
    $('log-amount').max = String(Math.round((goal.target - goal.completed) * 10) / 10);
    $('log-amount').value = String(Math.min(1, Math.round((goal.target - goal.completed) * 10) / 10));
    $('log-hint').textContent = type.hint;
  } else {
    $('goal-label').textContent = 'Your first goal is waiting';
    $('goal-count').textContent = 'Plant a goal below to start your story.';
  }
  updateChatControls();
  renderShop();
  renderJourney();
  showSaveStatus();
}

let visibleTrees = 12;

function displayDate(date) {
  return new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function renderJourney() {
  const days = weeklyProgress(state);
  const totals = Object.fromEntries(Object.keys(goalTypes).map(kind => [kind, 0]));
  for (const day of days) for (const kind of Object.keys(totals)) totals[kind] = Math.round((totals[kind] + day.totals[kind]) * 10) / 10;
  const list = document.createElement('dl');
  list.className = 'weekly-totals';
  for (const [kind, amount] of Object.entries(totals)) {
    const row = document.createElement('div');
    const name = document.createElement('dt');
    name.textContent = goalTypes[kind].label;
    const value = document.createElement('dd');
    value.textContent = `${amount} ${amount === 1 ? goalTypes[kind].singular : goalTypes[kind].unit}`;
    row.append(name, value);
    list.append(row);
  }
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = 'See each day';
  const daily = document.createElement('ul');
  daily.className = 'daily-list';
  for (const day of days) {
    const row = document.createElement('li');
    const date = document.createElement('strong');
    date.textContent = displayDate(day.date);
    const actions = Object.entries(day.totals).filter(([, amount]) => amount > 0).map(([kind, amount]) => `${amount} ${amount === 1 ? goalTypes[kind].singular : goalTypes[kind].unit} ${goalTypes[kind].verb}`);
    row.append(date, articleParagraph(actions.join(' · ') || 'Nothing recorded. Rest days are welcome.'));
    daily.append(row);
  }
  details.append(summary, daily);
  $('weekly-progress').replaceChildren(list, details);
  const badges = [
    ['First tree', 'Finish one goal', state.completedGoals.length >= 1],
    ['Story collector', 'Collect your first comic', state.ownedComics.length >= 1],
    ['Little forest', 'Finish three goals', state.completedGoals.length >= 3],
    ['Curious grower', 'Finish goals in three different categories', new Set(state.completedGoals.map(goal => goal.kind)).size >= 3],
  ];
  $('badge-list').replaceChildren(...badges.map(([name, description, earned]) => {
    const badge = document.createElement('li');
    badge.className = earned ? 'badge earned' : 'badge';
    const title = document.createElement('strong');
    title.textContent = name;
    badge.append(title, articleParagraph(description), articleParagraph(earned ? 'Earned — yours to keep' : 'Still to discover', 'badge-status'));
    return badge;
  }));
  $('forest-count').textContent = `${state.completedGoals.length} ${state.completedGoals.length === 1 ? 'tree' : 'trees'}`;
  $('forest-empty').hidden = state.completedGoals.length > 0;
  const trees = state.completedGoals.slice().reverse().slice(0, visibleTrees).map(goal => {
    const tree = document.createElement('li');
    const picture = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    picture.setAttribute('viewBox', '0 0 100 100');
    picture.setAttribute('aria-hidden', 'true');
    picture.innerHTML = '<ellipse cx="50" cy="88" rx="34" ry="6" fill="#d9e4cd"/><path d="M47 87V48h8v39" fill="#926b46"/><path d="M28 64C7 61 13 37 26 35c-2-22 26-30 38-15 25-4 33 26 19 35-1 19-29 22-34 10-6 7-15 6-21-1Z" fill="#537e50"/><circle cx="34" cy="42" r="4" fill="#eec476"/><circle cx="68" cy="49" r="4" fill="#eec476"/>';
    const label = document.createElement('strong');
    label.textContent = goalTypes[goal.kind].label;
    tree.append(picture, label, articleParagraph(`${goal.target} ${goal.target === 1 ? goalTypes[goal.kind].singular : goalTypes[goal.kind].unit}`), articleParagraph(goal.date ? displayDate(goal.date) : 'From your earlier save', 'tree-date'));
    return tree;
  });
  $('forest-list').replaceChildren(...trees);
  $('more-trees').hidden = visibleTrees >= state.completedGoals.length;
  $('welcome-steps').hidden = state.tourDismissed;
}

function applyReadingOptions() {
  document.documentElement.classList.toggle('large-text', state.preferences.largeText);
  document.documentElement.classList.toggle('high-contrast', state.preferences.highContrast);
  $('large-text').checked = state.preferences.largeText;
  $('high-contrast').checked = state.preferences.highContrast;
}

function articleCard(article) {
  const card = document.createElement('article');
  card.className = `article-card color-${article.color}`;
  const cover = document.createElement('div');
  cover.className = 'story-cover';
  cover.append(storyPicture(article.cover));
  const heading = document.createElement('div');
  heading.className = 'article-card-heading';
  const icon = document.createElement('span');
  icon.className = 'article-icon';
  icon.textContent = article.emoji;
  icon.setAttribute('aria-hidden', 'true');
  const text = document.createElement('div');
  const category = document.createElement('p');
  category.className = 'article-category';
  category.textContent = article.category;
  const title = document.createElement('h3');
  title.textContent = article.title;
  text.append(category, title);
  heading.append(icon, text);
  const preview = document.createElement('p');
  preview.className = 'article-preview';
  preview.textContent = article.preview;
  const open = document.createElement('button');
  open.type = 'button';
  open.className = 'article-open';
  open.textContent = state.shopUnlocked ? 'Read the story' : 'Locked until your first tree is grown';
  open.disabled = !state.shopUnlocked;
  open.addEventListener('click', () => openArticle(article));
  card.append(cover, heading, preview, open);
  return card;
}

function renderShop() {
  const featured = state.goal ? featuredArticle(state.goal.kind) : null;
  const visible = featured ? [featured, ...articles.map(a => a.id).filter(id => id !== featured)] : articles.map(a => a.id);
  $('shop-state').textContent = state.shopUnlocked ? 'Open' : 'Locked';
  $('shop-state').classList.toggle('unlocked', state.shopUnlocked);
  $('shop-description').textContent = state.shopUnlocked
    ? 'Your first tree opened the shop. Articles stay free, and eco comics can be collected with leaves you earned by recording safe progress.'
    : 'Free true stories and little green comics are waiting. Keep taking small steps—your first fully grown tree will open the door.';
  $('shop-lock-note').textContent = state.shopUnlocked
    ? 'Articles stay free. Comics use earned leaves only—never real money or personal information.'
    : 'Finish one goal to open free articles and leaf-powered comics. Keep going—one small action at a time.';
  $('article-shelf').replaceChildren(...visible.map(id => articleCard(articles.find(article => article.id === id))));
  renderComicShop();
}

function articleParagraph(text, className = '') {
  const paragraph = document.createElement('p');
  paragraph.textContent = text;
  if (className) paragraph.className = className;
  return paragraph;
}

function openArticle(article) {
  stopReading();
  const content = document.createElement('div');
  content.className = `article-reader color-${article.color}`;
  const label = document.createElement('p');
  label.className = 'eyebrow';
  const icon = document.createElement('span');
  icon.className = 'article-icon';
  icon.textContent = article.emoji;
  icon.setAttribute('aria-hidden', 'true');
  label.append(icon, article.category);
  const title = document.createElement('h2');
  title.textContent = article.title;
  content.append(label, title, readAloudControls([article.title, ...article.paragraphs, article.action]), ...article.paragraphs.map(paragraph => articleParagraph(paragraph)));
  const action = articleParagraph(article.action, 'article-action');
  content.append(action);
  const source = document.createElement('a');
  source.href = article.source.url;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  source.textContent = `${article.source.title} ↗`;
  content.append(articleParagraph('READ THE REAL SOURCE', 'article-source-label'), source);
  const ask = document.createElement('button');
  ask.type = 'button';
  ask.className = 'article-question';
  ask.textContent = isGitHubPages ? 'AI guide is available in the local app' : 'Ask your guide about this';
  ask.disabled = isGitHubPages;
  ask.addEventListener('click', () => {
    $('question').value = article.question;
    updateChatControls();
    closeDialog();
    $('question').focus();
    chatFeedback('Press the check mark to ask the AI about this article.');
    document.querySelector('.guide-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  content.append(ask);
  $('dialog-content').replaceChildren(content);
  $('info-dialog').showModal();
}

function leafEmoji() {
  const leaf = document.createElement('span');
  leaf.className = 'leaf-emoji';
  leaf.textContent = '🍃';
  leaf.setAttribute('aria-hidden', 'true');
  return leaf;
}

function storyPicture(panel) {
  const image = document.createElement('img');
  image.className = 'comic-picture';
  image.src = panel.image;
  image.alt = panel.alt;
  image.width = 1024;
  image.height = 504;
  image.loading = 'lazy';
  image.decoding = 'async';
  return image;
}

function comicCard(comic) {
  const owned = state.ownedComics.includes(comic.id);
  const card = document.createElement('article');
  card.className = `comic-card color-${comic.color}${owned ? ' owned' : ''}`;
  const cover = document.createElement('div');
  cover.className = 'story-cover';
  const issue = document.createElement('span');
  issue.className = 'comic-issue';
  issue.textContent = `PICTURE STORY ${comic.issue}`;
  cover.append(storyPicture(comic.panels[1]), issue);
  const title = document.createElement('h4');
  title.textContent = comic.title;
  const teaser = document.createElement('p');
  teaser.className = 'comic-preview';
  teaser.textContent = comic.teaser;
  const price = document.createElement('span');
  price.className = 'comic-price';
  if (owned) price.textContent = 'In your collection';
  else price.append(leafEmoji(), `${comic.price} leaves`);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `comic-buy${owned ? ' owned' : ''}${!owned && state.leaves < comic.price ? ' unaffordable' : ''}`;
  button.textContent = owned ? 'Read again' : state.shopUnlocked ? `Buy for ${comic.price} leaves` : 'Unlocks with your first tree';
  if (!owned && state.shopUnlocked) button.prepend(leafEmoji());
  button.disabled = !state.shopUnlocked;
  button.addEventListener('click', () => {
    if (!state.shopUnlocked) return;
    if (owned) openComic(comic);
    else buyComic(comic);
  });
  card.append(cover, title, teaser, price, button);
  return card;
}

function renderComicShop() {
  const leafLabel = document.createElement('span');
  leafLabel.textContent = `${state.leaves} ${state.leaves === 1 ? 'leaf' : 'leaves'}`;
  $('leaf-balance').replaceChildren(leafEmoji(), leafLabel);
  $('comic-shop-note').textContent = state.shopUnlocked
    ? 'Pick a picture story! Use your leaves to collect it, then read it as often as you like. No real money.'
    : 'See a story you like? Grow your first tree to open the shop. Every 10% of progress earns one leaf.';
  $('comic-shelf').replaceChildren(...comics.map(comicCard));
}

function buyComic(comic) {
  if (!state.shopUnlocked) return comicFeedback('Grow your first tree to open the comic shelf.', true);
  if (state.ownedComics.includes(comic.id)) return openComic(comic);
  if (state.leaves < comic.price) {
    return comicFeedback(`You need ${comic.price - state.leaves} more ${comic.price - state.leaves === 1 ? 'leaf' : 'leaves'} for this comic. Record more safe progress to earn them.`, true);
  }
  state.leaves -= comic.price;
  state.ownedComics = [...state.ownedComics, comic.id];
  persist();
  renderComicShop();
  renderJourney();
  comicFeedback(`You collected “${comic.title}.” It is yours to read anytime.`);
  openComic(comic);
}

function openComic(comic) {
  stopReading();
  const content = document.createElement('div');
  content.className = `comic-reader color-${comic.color}`;
  const label = articleParagraph(`ECO COMIC ${comic.issue} · A MADE-UP STORY WITH REAL FACTS`, 'eyebrow');
  const title = document.createElement('h2');
  title.textContent = comic.title;
  const teaser = articleParagraph(comic.teaser, 'comic-teaser');
  const panels = document.createElement('div');
  panels.className = 'comic-panels';
  const reading = document.createElement('div');
  const navigation = document.createElement('nav');
  navigation.className = 'comic-navigation';
  navigation.setAttribute('aria-label', 'Story pictures');
  const previous = document.createElement('button');
  previous.type = 'button';
  previous.className = 'secondary-button';
  previous.textContent = 'Back';
  const page = articleParagraph('', 'comic-page');
  page.setAttribute('role', 'status');
  const next = document.createElement('button');
  next.type = 'button';
  next.className = 'primary-button';
  next.textContent = 'Next picture';
  const action = articleParagraph(comic.action, 'comic-action');
  let index = 0;
  const showPanel = () => {
    stopReading();
    const panel = comic.panels[index];
    const frame = document.createElement('section');
    frame.className = 'comic-panel';
    const body = document.createElement('div');
    body.className = 'comic-panel-body';
    const heading = document.createElement('h3');
    heading.textContent = `${index + 1}. ${panel.title}`;
    body.append(heading, articleParagraph(panel.text));
    const picture = storyPicture(panel);
    picture.loading = 'eager';
    frame.append(picture, body);
    panels.replaceChildren(frame);
    const last = index === comic.panels.length - 1;
    reading.replaceChildren(readAloudControls([comic.title, panel.title, panel.text, ...(last ? [comic.action] : [])]));
    page.textContent = `Picture ${index + 1} of ${comic.panels.length}: ${panel.title}`;
    previous.disabled = index === 0;
    next.disabled = last;
    action.hidden = !last;
  };
  previous.addEventListener('click', () => { if (index > 0) { index--; showPanel(); if (previous.disabled) next.focus(); } });
  next.addEventListener('click', () => { if (index < comic.panels.length - 1) { index++; showPanel(); if (next.disabled) previous.focus(); } });
  navigation.append(previous, page, next);
  const sourceLabel = articleParagraph('READ THE REAL SOURCE', 'article-source-label');
  const source = document.createElement('a');
  source.href = comic.source.url;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  source.textContent = `${comic.source.title} ↗`;
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'comic-back';
  back.textContent = 'Back to the comic shelf';
  back.addEventListener('click', () => closeDialog());
  content.append(label, title, teaser, panels, navigation, reading, action, sourceLabel, source, back);
  showPanel();
  $('dialog-content').replaceChildren(content);
  $('info-dialog').showModal();
}

for (const [value, type] of Object.entries(goalTypes)) {
  const option = document.createElement('option');
  option.value = value;
  option.textContent = type.label;
  $('goal-kind').append(option);
}
for (const sample of sampleGoals) {
  const button = document.createElement('button');
  button.type = 'button';
  const title = document.createElement('strong');
  title.textContent = sample.title;
  const description = document.createElement('span');
  description.textContent = sample.description;
  button.append(title, description);
  button.title = `Suggested goal: ${sample.description}`;
  button.addEventListener('click', () => {
    $('goal-kind').value = sample.kind;
    $('goal-target').value = String(sample.target);
    updateGoalInput();
    feedback('Idea ready. Press “Plant my goal” to start at zero. Only record things you really do.');
    $('goal-target').focus();
  });
  $('samples').append(button);
}
$('goal-kind').addEventListener('change', updateGoalInput);
$('goal-form').addEventListener('submit', event => {
  event.preventDefault();
  const goal = { kind: selectedKind, target: Number($('goal-target').value), completed: 0 };
  if (!validGoal(goal)) return feedback('Choose a positive target up to 10,000. Use whole items, or tenths for kWh.', true);
  state.goal = goal;
  state.goalArchived = false;
  state.tourDismissed = true;
  persist();
  renderGoal();
  feedback(isGitHubPages ? 'Your goal is planted. Take a safe step, then record what you did. You’ve got this.' : 'Your goal is planted. Ask your guide for one safe first step. You’ve got this.');
  if (!isGitHubPages) $('question').focus({ preventScroll: true });
});
$('log-form').addEventListener('submit', event => {
  event.preventDefault();
  if (busy) return;
  const updated = recordProgress(state, Number($('log-amount').value));
  if (!updated) return feedback('Enter a positive amount no larger than what is left in your goal.', true);
  const after = progress(updated.goal);
  const earned = updated.leaves - state.leaves;
  state = updated;
  persist();
  renderGoal();
  const leafNote = earned ? ` You earned ${earned} ${earned === 1 ? 'leaf' : 'leaves'} for the comic shelf.` : '';
  feedback(after === 100 ? `100% recorded. Your tree is fully grown—the Growth Shop is open!${leafNote}` : `${after}% recorded. Small steps count.${leafNote}`);
});

function closeDialog() {
  stopReading();
  $('info-dialog').close();
}

function showDialog(html) {
  stopReading();
  $('dialog-content').innerHTML = html;
  $('info-dialog').showModal();
}
function confirmChange() {
  if (busy) return;
  showDialog('<h2>A fresh little start?</h2><p>This clears only your active goal. Unfinished progress will no longer grow this tree, but your recorded weekly actions, finished forest, leaves, comics, and privacy warnings stay. There is no pressure to start over.</p><div class="dialog-actions"><button class="danger-button" id="confirm-change">Start another goal</button><button class="text-button" id="cancel-change">Keep my tree</button></div>');
  $('cancel-change').addEventListener('click', () => closeDialog());
  $('confirm-change').addEventListener('click', () => {
    if (busy) return;
    state.goal = null;
    state.goalArchived = false;
    persist();
    $('chat-area').replaceChildren();
    $('question').value = '';
    renderGoal();
    renderShop();
    feedback('Choose a new goal when you feel ready.');
    closeDialog();
    $('goal-kind').focus();
  });
}
$('change-goal').addEventListener('click', confirmChange);
$('new-goal').addEventListener('click', confirmChange);
$('close-dialog').addEventListener('click', () => closeDialog());
$('info-dialog').addEventListener('close', stopReading);
$('info-dialog').addEventListener('cancel', stopReading);
$('how-button').addEventListener('click', () => showDialog('<h2>Three steps to a growing garden</h2><ol><li><strong>Pick a goal.</strong> Choose a safe starter idea or set your own target. Every new goal starts at zero.</li><li><strong>Record your actions.</strong> Only add what you actually did. Your tree grows every 20%, and each 10% earns a leaf.</li><li><strong>Grow and discover.</strong> A completed tree stays in your forest and opens the Growth Shop. Read free articles or collect picture comics with leaves.</li></ol><p>Your weekly view keeps different units separate. Badges celebrate milestones, never missed-day streaks. These are symbolic trees, not real trees planted or proof of pollution prevented.</p><p>Use “Reading options & save my progress” for larger text, stronger contrast, or a backup file. Restoring replaces progress after you confirm; privacy warnings stay. Chats are never included.</p><p>The AI answers only when you submit a question with the check mark. Listening to a story uses an available English voice on your device, not AI or your AI credit.</p>'));
$('sources-button').addEventListener('click', () => showDialog('<h2>Real sources. Small steps.</h2><p>Our guide uses these checked sources, not a live web search. Older figures keep their original dates.</p><ul><li><a href="https://www.epa.gov/facts-and-figures-about-materials-waste-and-recycling/national-overview-facts-and-figures-materials" target="_blank" rel="noopener noreferrer">EPA: everyday waste in the U.S.</a><br>292.4 million tons generated in 2018. This is not a measurement of litter.</li><li><a href="https://www.epa.gov/facts-and-figures-about-materials-waste-and-recycling/plastics-material-specific-data" target="_blank" rel="noopener noreferrer">EPA: plastic recycling</a><br>8.7% of plastic municipal waste recycled in 2018. The rest did not all enter the ocean.</li><li><a href="https://marinedebris.noaa.gov/why-marine-debris-problem/ingestion" target="_blank" rel="noopener noreferrer">NOAA: plastic and wildlife</a><br>Eating plastic can injure animals and block their digestive systems.</li><li><a href="https://www.epa.gov/recycle/preventing-wasted-food-home" target="_blank" rel="noopener noreferrer">EPA: prevent wasted food at home</a><br>Plan around food you have before buying more.</li></ul><p>Existing tools such as Recycle Coach already help people recycle. Our prototype combines a personal goal, a tree, and guidance based on recorded progress. We have not proven it changes habits better than other tools.</p>'));

$('more-trees').addEventListener('click', () => { visibleTrees += 12; renderJourney(); });
$('dismiss-welcome').addEventListener('click', () => {
  state.tourDismissed = true;
  persist();
  $('welcome-steps').hidden = true;
  $('how-button').focus();
});
$('start-welcome').addEventListener('click', () => {
  const target = state.goal ? $('goal-card') : $('sample-section');
  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  if (!state.goal) $('samples').querySelector('button').focus({ preventScroll: true });
  else if (progress(state.goal) < 100) $('log-amount').focus({ preventScroll: true });
  else $('new-goal').focus({ preventScroll: true });
});
for (const [id, preference] of [['large-text', 'largeText'], ['high-contrast', 'highContrast']]) {
  $(id).addEventListener('change', () => {
    state.preferences[preference] = $(id).checked;
    applyReadingOptions();
    persist();
  });
}
$('export-save').addEventListener('click', () => {
  const file = new Blob([exportSave(state)], { type: 'application/json' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = `de-pollution-save-${localDateKey()}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  $('backup-feedback').textContent = 'Save file prepared. Check your browser’s downloads and keep it somewhere safe.';
});
$('import-save').addEventListener('change', async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file || busy) return;
  try {
    if (file.size > 2 * 1024 * 1024) throw new Error('Choose a De-Pollution save smaller than 2 MB.');
    const text = await file.text();
    const restored = parseSave(text, state);
    if (busy) {
      $('backup-feedback').textContent = 'Please wait until your guide has finished before restoring a save.';
      return;
    }
    showDialog('<h2>Restore this garden?</h2><p id="restore-summary"></p><p>This replaces your current goal, forest, weekly records, leaves, comics, and reading settings. Download your current save first if you want to keep it. AI privacy warnings cannot be removed by restoring.</p><div class="dialog-actions"><button class="danger-button" id="confirm-restore">Replace my progress</button><button class="secondary-button" id="cancel-restore">Keep my current garden</button></div>');
    $('restore-summary').textContent = `${restored.completedGoals.length} finished trees, ${restored.leaves} leaves, and ${restored.ownedComics.length} comics. ${restored.goal ? `${goalTypes[restored.goal.kind].label}: ${restored.goal.completed} of ${restored.goal.target} ${goalTypes[restored.goal.kind].unit}.` : 'No active goal.'}`;
    $('cancel-restore').addEventListener('click', () => {
      closeDialog();
      $('backup-feedback').textContent = 'Restore canceled. Your garden has not changed.';
    });
    $('confirm-restore').addEventListener('click', () => {
      if (busy) return;
      const next = parseSave(text, { ...state, privacyStrikes: Math.max(state.privacyStrikes, loadState().state.privacyStrikes) });
      if (!saveState(next)) {
        $('backup-feedback').textContent = 'Browser saving is unavailable. Nothing was replaced. Keep your save file and try again when saving works.';
        closeDialog();
        return;
      }
      state = next;
      savingWorks = true;
      visibleTrees = 12;
      $('chat-area').replaceChildren();
      $('question').value = '';
      chatFeedback('');
      comicFeedback('');
      feedback('Your saved garden is back.');
      applyReadingOptions();
      renderGoal();
      closeDialog();
      $('backup-feedback').textContent = 'Garden restored. Your privacy warnings were kept.';
    });
  } catch {
    $('backup-feedback').textContent = 'This file could not be restored. Choose a valid De-Pollution save under 2 MB. Your current garden has not changed.';
  }
});
$('question').addEventListener('input', updateChatControls);
document.querySelectorAll('[data-prompt]').forEach(button => button.addEventListener('click', () => {
  $('question').value = button.dataset.prompt;
  updateChatControls();
  $('question').focus();
  if (!state.goal) chatFeedback('Plant your goal first, then press the check mark to ask.');
}));

async function recordPrivacyWarning() {
  state.privacyStrikes = Math.min(2, state.privacyStrikes + 1);
  $('question').value = '';
  persist();
  chatFeedback(privacyMessage(state.privacyStrikes), state.privacyStrikes >= 2);
  updateChatControls();
  try {
    const response = await fetch(aiPath('privacy-warning'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(5000) });
    const data = await response.json();
    if (Number.isInteger(data.privacyStrikes)) {
      state.privacyStrikes = Math.max(state.privacyStrikes, data.privacyStrikes);
      persist();
    }
  } catch {}
  chatFeedback(privacyMessage(state.privacyStrikes), state.privacyStrikes >= 2);
  updateChatControls();
}

$('chat-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || state.privacyStrikes >= 2 || !configChecked) return;
  if (!state.goal) return chatFeedback('Plant a goal first so your guide can help with your next step.');
  const question = $('question').value.trim();
  if (!question) return;
  if (containsPersonalInformation(question)) {
    busy = true;
    try { await recordPrivacyWarning(); }
    finally { busy = false; updateChatControls(); }
    return;
  }
  busy = true;
  chatFeedback('');
  updateChatControls();
  const userMessage = document.createElement('div');
  userMessage.className = 'user-message';
  userMessage.textContent = question;
  const thinking = document.createElement('div');
  thinking.className = 'thinking-message';
  thinking.textContent = 'Thinking…';
  $('chat-area').replaceChildren(userMessage, thinking);
  try {
    const response = await fetch(aiPath('ask'), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, goal: state.goal }), signal: AbortSignal.timeout(55000),
    });
    const data = await response.json();
    thinking.remove();
    if (!response.ok) {
      if (Number.isInteger(data.privacyStrikes)) {
        state.privacyStrikes = Math.max(state.privacyStrikes, data.privacyStrikes);
        persist();
        userMessage.remove();
        $('question').value = '';
      }
      chatFeedback(data.error || 'The AI could not answer. Please check the key and internet connection with a trusted adult.', state.privacyStrikes >= 2);
      return;
    }
    const answer = document.createElement('div');
    answer.className = 'assistant-message';
    const label = document.createElement('span');
    label.className = 'message-eyebrow';
    label.textContent = data.classification === 'off_topic' ? 'GREEN GUIDE · GENERAL NOTE' : 'YOUR GREEN GUIDE';
    const text = document.createElement('p');
    text.textContent = data.answer;
    answer.append(label, text);
    if (data.classification === 'off_topic') answer.append(articleParagraph('This is outside your current goal, but you can ask your guide to bring it back to your next step.', 'off-topic-note'));
    if (data.sources?.length) {
      const links = document.createElement('div');
      links.className = 'source-links';
      for (const source of data.sources) {
        const url = new URL(source.url);
        if (url.protocol !== 'https:' || !['www.epa.gov', 'marinedebris.noaa.gov'].includes(url.hostname)) continue;
        const link = document.createElement('a');
        link.href = source.url;
        link.textContent = `${source.title} ↗`;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        links.append(link);
      }
      answer.append(links);
    }
    $('chat-area').append(answer);
    $('question').value = '';
    $('chat-area').scrollTop = $('chat-area').scrollHeight;
  } catch {
    thinking.remove();
    chatFeedback(isHostedSite
      ? 'The secure AI service could not answer. Please refresh and try again.'
      : 'The AI could not answer. Please ask a trusted adult to check the MindDo settings in .env and your internet connection, then try again.');
  } finally {
    busy = false;
    updateChatControls();
  }
});

async function checkConfig() {
  if (isGitHubPages) {
    $('connection-status').classList.add('unready');
    $('connection-status').querySelector('span:last-child').textContent = 'GitHub Pages · goals, articles, and comics work; AI is unavailable here';
    $('chat-area').replaceChildren();
    chatFeedback('GitHub Pages cannot run the AI server. You can still plant a goal, grow your tree, read articles, and collect eco comics with earned leaves. Use the app running on your computer for AI guidance. Never upload an API key to GitHub.');
    updateChatControls();
    return;
  }
  try {
    const response = await fetch(aiPath('config'), { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error('SETUP_UNAVAILABLE');
    const config = await response.json();
    configChecked = true;
    if (Number.isInteger(config.privacyStrikes) && config.privacyStrikes > state.privacyStrikes) {
      state.privacyStrikes = Math.min(2, config.privacyStrikes);
      persist();
    }
    $('connection-status').classList.toggle('unready', !config.ready);
    $('connection-status').querySelector('span:last-child').textContent = config.ready
      ? `OpenAI ${config.model} ready · only answers when you ask`
      : isHostedSite
        ? config.message || 'AI setup needed · check the private settings on your hosting service.'
        : config.model ? `Model ${config.model} is set · add KEYGEN_URL and KEYGEN_TOKEN to .env` : 'AI setup needed · add the model and MindDo settings';
  } catch {
    $('connection-status').classList.add('unready');
    $('connection-status').querySelector('span:last-child').textContent = isHostedSite
      ? 'Hosted AI unavailable · refresh and try again'
      : 'Local server unavailable · restart and refresh';
    chatFeedback(isHostedSite
      ? 'The secure AI service could not be reached. Please refresh and try again.'
      : 'Please start the local server and refresh. If the AI still cannot answer, ask an adult to check the MindDo settings in .env.');
  }
  updateChatControls();
}
applyReadingOptions();
updateGoalInput();
renderGoal();
checkConfig();
document.addEventListener('visibilitychange', () => { if (!document.hidden) renderJourney(); });
window.addEventListener('storage', event => {
  if (event.key !== null && event.key !== 'de-pollution-v1') return;
  const warnings = loadState().state.privacyStrikes;
  if (warnings > state.privacyStrikes) {
    state.privacyStrikes = warnings;
    updateChatControls();
  }
});
