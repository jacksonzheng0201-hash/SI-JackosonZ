const supported = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
let active = null;
let generation = 0;

function localVoice() {
  return supported ? speechSynthesis.getVoices().find(voice => voice.localService && /^en(?:[-_]|$)/i.test(voice.lang)) : null;
}

export function stopReading() {
  generation++;
  if (supported) speechSynthesis.cancel();
  if (active) {
    active.listen.disabled = !localVoice();
    active.stop.disabled = true;
    active.status.textContent = 'Reading stopped.';
    active = null;
  }
}

export function readAloudControls(paragraphs) {
  const controls = document.createElement('div');
  controls.className = 'read-aloud';
  const listen = document.createElement('button');
  listen.type = 'button';
  listen.className = 'secondary-button';
  listen.dataset.readAloud = '';
  listen.textContent = 'Listen to this story';
  const stop = document.createElement('button');
  stop.type = 'button';
  stop.className = 'secondary-button';
  stop.textContent = 'Stop reading';
  stop.disabled = true;
  const status = document.createElement('p');
  status.className = 'reading-status';
  status.setAttribute('role', 'status');
  const available = Boolean(localVoice());
  listen.disabled = !available;
  status.textContent = available ? 'Uses an English voice on your device, not AI.' : 'Read-aloud needs an English voice installed on your device. You can still read the pictures and words.';
  listen.addEventListener('click', () => {
    stopReading();
    const voice = localVoice();
    if (!voice) return;
    const run = generation;
    active = { listen, stop, status };
    listen.disabled = true;
    stop.disabled = false;
    status.textContent = 'Reading aloud with your device’s voice.';
    const sentences = paragraphs.flatMap(text => text.split(/(?<=[.!?])\s+/)).filter(text => text.trim());
    let index = 0;
    const next = () => {
      if (run !== generation) return;
      if (index >= sentences.length) {
        stopReading();
        status.textContent = 'Finished reading.';
        return;
      }
      const utterance = new SpeechSynthesisUtterance(sentences[index++].trim());
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = 0.9;
      utterance.onend = next;
      utterance.onerror = () => {
        if (run !== generation) return;
        stopReading();
        status.textContent = 'Your device could not read this aloud. You can try again or read the pictures and words.';
      };
      speechSynthesis.speak(utterance);
    };
    try { next(); }
    catch {
      stopReading();
      status.textContent = 'Read-aloud is unavailable on this device right now.';
    }
  });
  stop.addEventListener('click', stopReading);
  controls.append(listen, stop, status);
  return controls;
}

if (supported) speechSynthesis.addEventListener('voiceschanged', () => {
  for (const button of document.querySelectorAll('[data-read-aloud]')) {
    if (button === active?.listen) continue;
    const available = Boolean(localVoice());
    button.disabled = !available;
    if (available) button.parentElement.querySelector('.reading-status').textContent = 'Uses an English voice on your device, not AI.';
  }
});
window.addEventListener('pagehide', stopReading);
