const $ = selector => document.querySelector(selector);
const storageKey = 'percent-harbour-v1';
const prefs = { sound: true, completed: 0, best: 0 };

function loadPreferences() {
  try {
    const data = JSON.parse(window.localStorage.getItem(storageKey));
    if (data?.version !== 1) return;
    if (typeof data.sound === 'boolean') prefs.sound = data.sound;
    if (Number.isSafeInteger(data.completed) && data.completed >= 0) prefs.completed = data.completed;
    if (Number.isSafeInteger(data.best) && data.best >= 0 && data.best <= 11) prefs.best = data.best;
  } catch {
    // The session remains playable when browser storage is unavailable.
  }
}

function savePreferences() {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify({ version: 1, ...prefs }));
  } catch {
    // Keep the current session's settings and record in memory.
  }
}

loadPreferences();

let audio;
function unlockAudio() {
  if (!prefs.sound) return;
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (Audio && !audio) audio = new Audio();
    if (audio && audio.state !== 'running') audio.resume().catch(() => {});
  } catch {
    // Audio is optional.
  }
}

function playSound(correct) {
  if (!prefs.sound || audio?.state !== 'running') return;
  try {
    const notes = correct ? [523.25, 659.25, 783.99] : [392, 329.63];
    for (const [index, note] of notes.entries()) {
      const time = audio.currentTime + index * .085;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.frequency.value = note;
      gain.gain.setValueAtTime(.0001, time);
      gain.gain.exponentialRampToValueAtTime(.105, time + .02);
      gain.gain.exponentialRampToValueAtTime(.0001, time + .21);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(time);
      osc.stop(time + .22);
    }
  } catch {
    // Preserve the answer even if the audio device becomes unavailable.
  }
}

let screen = 'home';
let run = [];
let index = 0;
let gridCount = 0;
let optionIndex = -1;
let attempts = 0;
let clean = [0, 0, 0];
let feedback = null;
let hinted = false;
let drag = null;
let finishedStages = 0;
let returnFocus = null;
let pauseReason = '';
const portrait = matchMedia('(orientation: portrait)');
const panel = $('#panel');
const modal = $('#modal');
const current = () => run[index];

function updateSound() {
  $('#sound').textContent = prefs.sound ? '音效開' : '音效關';
  $('#sound').setAttribute('aria-pressed', String(prefs.sound));
}

function renderScene() {
  const active = screen === 'game' ? current().stage : -1;
  $('#stations').innerHTML = stations.map(({ name }, i) => {
    const done = i < finishedStages;
    return '<div class="station ' + (done ? 'done' : i === active ? 'active' : '') + '">' +
      '<b>' + (i + 1) + ' · ' + name + '</b><small>' +
      (done ? '已完成' : i === active ? '進行中' : '待復育') + '</small></div>';
  }).join('');
  drawHarbour(active, finishedStages);
}

function format(value, unit = '') {
  return String(value) + (unit === '%' ? '%' : unit ? ' ' + unit : '');
}

function button(id, label, primary = false, attributes = '') {
  return '<button type="button" id="' + id + '" class="' + (primary ? 'primary' : 'secondary') +
    '" ' + attributes + '>' + label + '</button>';
}

function home() {
  panel.innerHTML = '<p class="eyebrow">小六數學 · 百分數</p><h1>百分數海港</h1>' +
    '<p class="deck">復育一座海邊花園。從接通灌溉開始，把種子和花苗送到需要的地方。</p>' +
    '<ol class="home-list">' + stations.map(({ action }, i) => '<li><b>0' + (i + 1) + '</b>' + action + '</li>').join('') +
    '</ol><div class="controls">' + button('start', '開始復育', true) + '</div>' +
    '<p class="footnote">3 個地點 · 11 項任務 · 無倒數' +
    (prefs.completed ? ' · 曾完成 ' + prefs.completed + ' 次' : '') + '</p>';
  $('#start').addEventListener('click', start);
}

function results() {
  const total = clean.reduce((sum, count) => sum + count, 0);
  const totals = stations.map((_, i) => run.filter(task => task.stage === i).length);
  panel.innerHTML = '<p class="eyebrow">所有任務完成</p><h2>海港花園重開了！</h2>' +
    '<p class="deck">你完成了 ' + run.length + ' 項任務，當中有 ' + total + ' 項一次答對，且沒有使用提示。</p>' +
    '<ul class="results">' + stations.map(({ name }, i) => '<li><strong>' + name +
      '</strong><span>完成 ' + totals[i] + ' 項 · 獨立一次答對 ' + clean[i] + ' 項</span></li>').join('') +
    '</ul><div class="controls">' + button('again', '再玩一局', true) + button('home', '返回首頁') + '</div>';
  $('#again').addEventListener('click', start);
  $('#home').addEventListener('click', () => {
    screen = 'home';
    finishedStages = 0;
    render();
    $('#start').focus({ preventScroll: true });
  });
}

function gridMarkup() {
  return '<div class="grid-tools"><div class="grid" role="slider" tabindex="0" aria-label="接通格數" ' +
    'aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + gridCount + '">' +
    Array.from({ length: 100 }, (_, i) => '<span class="' + (i < gridCount ? 'filled' : '') + '"></span>').join('') +
    '</div><div><div class="readout"><output id="cells">' + gridCount + '</output><small> / 100 格</small></div>' +
    '<div class="adjust">' + [-10, 10, -1, 1].map(value => '<button type="button" data-step="' + value +
      '" aria-label="' + (value > 0 ? '增加 ' : '減少 ') + Math.abs(value) + ' 格">' +
      (value > 0 ? '+' : '−') + Math.abs(value) + '</button>').join('') +
    '</div><p class="scale-note">橫掃或輕觸百格板。每行 10 格。</p></div></div>';
}

function choicesMarkup(task) {
  const selected = task.choices[optionIndex];
  return '<div class="crate"><span class="crate-label">' + (task.stage === 1 ? '已放入的標籤' : '裝配台讀數') +
    '</span><div class="crate-output" id="loaded" aria-live="polite">' +
    (selected === undefined ? '尚未放入' : format(selected, task.unit)) +
    '</div></div><div class="options" role="group" aria-label="可放入的選項">' +
    task.choices.map((value, i) => '<button type="button" class="option" data-choice="' + i +
      '" aria-pressed="' + (i === optionIndex) + '" aria-label="' + format(value, task.unit) + '">' +
      '<span>' + format(value, task.unit) + '</span><small>按 ' + (i + 1) + '</small></button>').join('') +
    '</div>';
}

function explanatoryBar(task) {
  if (task.stage !== 2) return '';
  const max = task.kind === 'increase' ? task.answer : task.whole;
  const left = (task.kind === 'increase' ? task.whole :
    task.kind === 'decrease' ? task.answer : task.part) * 100 / max;
  const extra = (task.kind === 'increase' || task.kind === 'decrease') ? task.part * 100 / max : 0;
  const key = task.kind === 'increase' ? '綠色是原有數量，啡色是新增的花苗。' :
    task.kind === 'decrease' ? '綠色是餘下數量，啡色是減少的花苗。' :
    '整條代表原有的 ' + task.whole + ' 株，綠色代表運走的 ' + task.part + ' 株。';
  return '<div class="bar" aria-hidden="true"><span style="width:' + left + '%"></span>' +
    '<span class="change" style="width:' + extra + '%"></span></div><p class="bar-key">' + key + '</p>';
}

function game() {
  const task = current();
  panel.innerHTML = '<div class="taskbar"><span>' + stations[task.stage].name + '</span><span>任務 ' +
    (index + 1) + ' / ' + run.length + '</span></div><div class="progress" aria-hidden="true">' +
    run.map((_, i) => '<i class="' + (i < index || (i === index && feedback?.correct) ? 'done' : i === index ? 'active' : '') + '"></i>').join('') +
    '</div><h2>' + stations[task.stage].tool + '</h2><p class="prompt">' + task.prompt + '</p>' +
    (task.kind === 'grid' ? gridMarkup() : choicesMarkup(task)) +
    (feedback ? '<div class="feedback' + (feedback.correct ? '' : ' wrong') + '" role="status"><b>' +
      (feedback.correct ? '任務完成' : '再試一次') + '</b><p>' +
      (feedback.correct ? task.explain : '剛才選了 ' + format(feedback.value, task.unit) + '。' + task.hint) +
      '</p>' + (feedback.correct ? explanatoryBar(task) : '') + '</div>' :
      '<div id="hint-box" class="feedback" role="status"' + (hinted ? '' : ' hidden') + '>' +
      (hinted ? task.hint : '') + '</div>') +
    '<div class="controls task-controls">' +
    (feedback ? button('continue', feedback.correct ? (index === run.length - 1 ? '查看成果' : '下一項任務') : '繼續調整', true) :
      button('submit', task.kind === 'grid' ? '接通灌溉' : task.stage === 1 ? '貼上標籤' : '確認調配', true,
        task.choices && optionIndex < 0 ? 'disabled' : '') + button('hint', '提示', false, hinted ? 'disabled' : '')) + '</div>';

  if (feedback) {
    panel.querySelectorAll('.option, .adjust button').forEach(control => { control.disabled = true; });
    const slider = $('.grid');
    if (slider) {
      slider.tabIndex = -1;
      slider.setAttribute('aria-disabled', 'true');
    }
    $('#continue').addEventListener('click', next);
    return;
  }

  $('#submit').addEventListener('click', submit);
  $('#hint').addEventListener('click', () => {
    hinted = true;
    const hint = $('#hint-box');
    hint.hidden = false;
    hint.textContent = task.hint;
    $('#hint').disabled = true;
    hint.tabIndex = -1;
    hint.focus({ preventScroll: false });
  });
  if (task.kind === 'grid') bindGrid();
  else panel.querySelectorAll('.option').forEach(control => {
    control.addEventListener('click', () => selectOption(Number(control.dataset.choice)));
  });
}

function render() {
  panel.classList.toggle('game', screen === 'game');
  $('#pause').hidden = screen !== 'game';
  renderScene();
  if (screen === 'game') game();
  else if (screen === 'results') results();
  else home();
}

function updateGrid(count) {
  gridCount = Math.max(0, Math.min(100, count));
  const grid = $('.grid');
  grid.setAttribute('aria-valuenow', String(gridCount));
  $('#cells').textContent = gridCount;
  [...grid.children].forEach((cell, i) => cell.classList.toggle('filled', i < gridCount));
}

function bindGrid() {
  const grid = $('.grid');
  panel.querySelectorAll('[data-step]').forEach(control => {
    control.addEventListener('click', () => updateGrid(gridCount + Number(control.dataset.step)));
  });
  const readPointer = event => {
    const rect = grid.getBoundingClientRect();
    const padding = 6;
    const x = Math.floor((event.clientX - rect.left - padding) / (rect.width - padding * 2) * 10);
    const y = Math.floor((event.clientY - rect.top - padding) / (rect.height - padding * 2) * 10);
    const bounded = n => Math.max(0, Math.min(9, n));
    updateGrid(bounded(y) * 10 + bounded(x) + 1);
  };
  grid.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    drag = { id: event.pointerId, initial: gridCount };
    grid.setPointerCapture(event.pointerId);
    readPointer(event);
  });
  grid.addEventListener('pointermove', event => {
    if (drag?.id === event.pointerId) readPointer(event);
  });
  grid.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return;
    readPointer(event);
    drag = null;
  });
  for (const name of ['pointercancel', 'lostpointercapture']) {
    grid.addEventListener(name, event => {
      if (drag?.id === event.pointerId) cancelDrag();
    });
  }
}

function cancelDrag() {
  if (!drag) return;
  const { initial, id } = drag;
  drag = null;
  const grid = $('.grid');
  if (grid?.hasPointerCapture(id)) grid.releasePointerCapture(id);
  if (grid) updateGrid(initial);
}

function selectOption(i) {
  optionIndex = i;
  panel.querySelectorAll('.option').forEach((control, j) => control.setAttribute('aria-pressed', String(j === i)));
  const task = current();
  $('#loaded').textContent = format(task.choices[i], task.unit);
  $('#submit').disabled = false;
}

function resetTask() {
  gridCount = 0;
  optionIndex = -1;
  attempts = 0;
  feedback = null;
  hinted = false;
  drag = null;
}

function start() {
  run = assemble();
  index = 0;
  clean = [0, 0, 0];
  finishedStages = 0;
  resetTask();
  screen = 'game';
  render();
  panel.focus({ preventScroll: true });
  if (portrait.matches && matchMedia('(pointer: coarse)').matches) showPause('portrait');
}

function submit() {
  if (feedback || modal.open) return;
  const task = current();
  const value = task.kind === 'grid' ? gridCount : task.choices[optionIndex];
  if (value === undefined) return;
  const correct = value === task.answer;
  if (correct && attempts === 0 && !hinted) clean[task.stage]++;
  attempts++;
  feedback = { value, correct };
  playSound(correct);
  const nextTask = run[index + 1];
  if (correct && nextTask?.stage !== task.stage) {
    finishedStages = task.stage + 1;
    renderScene();
  }
  game();
  $('#continue').focus({ preventScroll: false });
}

function next() {
  if (modal.open || !feedback) return;
  if (feedback.correct) {
    if (index === run.length - 1) {
      screen = 'results';
      prefs.completed++;
      prefs.best = Math.max(prefs.best, clean.reduce((sum, count) => sum + count, 0));
      savePreferences();
    } else {
      index++;
      resetTask();
    }
  }
  feedback = null;
  render();
  panel.focus({ preventScroll: false });
}

function openModal(title, body, label) {
  if (modal.open) return;
  returnFocus = document.activeElement;
  $('#modal-body').innerHTML = '<h2 id="modal-title">' + title + '</h2>' + body +
    button('close-modal', label, true, 'autofocus');
  modal.showModal();
  $('#close-modal').addEventListener('click', closeModal);
}

function closeModal() {
  if (!modal.open) return;
  modal.close();
  pauseReason = '';
  if (returnFocus instanceof HTMLElement && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
}

function showPause(reason) {
  if (screen !== 'game' || modal.open) return;
  cancelDrag();
  pauseReason = reason;
  const body = reason === 'portrait' ?
    '把 iPad 轉到橫向，可以同時看到地圖和任務。也可繼續用直向遊玩。' :
    '你的任務已暫停。準備好就可以繼續。';
  openModal(reason === 'portrait' ? '遊戲已暫停' : '暫停', '<p>' + body + '</p>', '繼續遊戲');
}

function help() {
  cancelDrag();
  openModal('復育指南', '<ul><li>百格板：輕觸或拖動來接通相連格子。可用 ＋／− 按鈕微調。</li>' +
    '<li>裝配台：按一張卡放入，再確認。答錯可改選。</li>' +
    '<li>鍵盤：用方向鍵調整格數，數字 1–3 選卡，Tab 移動焦點，Enter 確認按鈕，Esc 暫停或繼續。</li></ul>', '關閉');
}

document.addEventListener('click', event => {
  if (event.isTrusted && event.target.closest('button') && event.target.id !== 'sound') unlockAudio();
}, { capture: true });
$('#sound').addEventListener('click', () => {
  prefs.sound = !prefs.sound;
  if (prefs.sound) unlockAudio();
  updateSound();
  savePreferences();
});
$('#help').addEventListener('click', help);
$('#pause').addEventListener('click', () => showPause('button'));
modal.addEventListener('cancel', event => {
  event.preventDefault();
  closeModal();
});
portrait.addEventListener('change', event => {
  if (event.matches) showPause('portrait');
  else if (pauseReason === 'portrait' && modal.open) $('#modal-body p').textContent = '橫向畫面已就緒。準備好就可以繼續。';
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') showPause('visibility');
});
window.addEventListener('blur', () => showPause('blur'));
document.addEventListener('keydown', event => {
  if (screen !== 'game' || modal.open || event.altKey || event.metaKey || event.ctrlKey) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    showPause('keyboard');
    return;
  }
  if (feedback) return;
  const task = current();
  if (task.kind === 'grid' && event.target.matches('#panel, .grid')) {
    const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 10, ArrowDown: -10 };
    if (Object.hasOwn(steps, event.key)) {
      event.preventDefault();
      updateGrid(gridCount + steps[event.key]);
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      updateGrid(event.key === 'Home' ? 0 : 100);
    }
  } else if (task.choices && /^[123]$/.test(event.key)) {
    event.preventDefault();
    const option = Number(event.key) - 1;
    selectOption(option);
    panel.querySelectorAll('.option')[option].focus({ preventScroll: true });
  }
});

updateSound();
render();
