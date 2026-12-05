const stations = [
  { name: '灌溉平台', action: '接通百格灌溉板', tool: '百格板' },
  { name: '種子碼頭', action: '配對種子標籤', tool: '標籤裝配台' },
  { name: '海邊苗圃', action: '調配花苗', tool: '花苗裝配台' }
];

function shuffle(items, random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function decimal(hundredths) {
  const whole = Math.floor(hundredths / 100);
  const fraction = String(hundredths % 100).padStart(2, '0').replace(/0+$/, '');
  return fraction ? whole + '.' + fraction : String(whole);
}

function gridTask(p) {
  return {
    kind: 'grid', stage: 0, p, answer: p, unit: '格',
    prompt: '接通 ' + p + '% 的灌溉格。',
    hint: '整塊板有 100 格。想想每 100 格要接通多少格。',
    explain: '每 100 格接通 ' + p + ' 格，就是 ' + p + '%。'
  };
}

const fractions = [[1, 4], [3, 5], [7, 20], [9, 25], [7, 10], [3, 4], [4, 5], [3, 2]];

function conversionTask(kind, percent, numerator, denominator) {
  const p = percent;
  const d = decimal(p);
  const fraction = numerator + '/' + denominator;
  const equation = numerator === undefined ? p + '/100 = ' + d + ' = ' + p + '%' :
    p + '/100 = ' + fraction + ' = ' + p + '%';
  const base = { stage: 1, kind, p, numerator, denominator, explain: equation + '。' };
  if (kind === 'percentToDecimal') {
    return { ...base, prompt: '把 ' + p + '% 的標籤換成小數。', answer: d,
      choices: [d, decimal(p * 10), decimal(p + 10)],
      hint: p + '% 的意思是 ' + p + ' 除以 100。' };
  }
  if (kind === 'decimalToPercent') {
    return { ...base, prompt: '把小數 ' + d + ' 的標籤換成百分數。', answer: p + '%',
      choices: [p + '%', decimal(p * 10) + '%', (p + 10) + '%'],
      hint: '先把 ' + d + ' 寫成分母是 100 的分數，再用 % 表示。' };
  }
  if (kind === 'fractionToPercent') {
    return { ...base, prompt: '把分數 ' + fraction + ' 的標籤換成百分數。', answer: p + '%',
      choices: [p + '%', numerator + '%', (p + 10) + '%'],
      hint: '分母擴大至 100 時，分子要乘以相同的數。' };
  }
  return { ...base, prompt: '把 ' + p + '% 的標籤換成最簡分數。', answer: fraction,
    choices: [fraction, (numerator + 1) + '/' + denominator, numerator + '/' + (denominator + 1)],
    hint: '先寫成 ' + p + '/100，再把分子和分母同除以公因數。' };
}

function supplyTask(kind, whole, p) {
  const part = whole * p / 100;
  const base = { stage: 2, kind, whole, part, p };
  if (kind === 'rate') {
    return { ...base, unit: '%', answer: p, choices: [p, part, 100 - p],
      prompt: '苗圃有 ' + whole + ' 株花苗，其中 ' + part + ' 株準備運走。運走的佔百分之幾？',
      hint: '全部 ' + whole + ' 株是 100%。用準備運走的數量除以全部。',
      explain: part + ' ÷ ' + whole + ' = ' + decimal(p) + ' = ' + p + '%。' };
  }
  if (kind === 'part') {
    return { ...base, unit: '株', answer: part, choices: [part, whole - part, p],
      prompt: '苗圃有 ' + whole + ' 株花苗。要送出其中的 ' + p + '%，應裝上多少株？',
      hint: '把百分數寫成小數，再乘以全部 ' + whole + ' 株。',
      explain: whole + ' × ' + p + '% = ' + whole + ' × ' + decimal(p) + ' = ' + part + '（株）。' };
  }
  const increase = kind === 'increase';
  const answer = whole + (increase ? part : -part);
  return { ...base, unit: '株', answer, choices: [answer, part, whole + (increase ? -part : part)],
    prompt: '苗圃原有 ' + whole + ' 株花苗。' + (increase ? '增加' : '減少') + ' ' + p + '% 後，有多少株？',
    hint: '用原有的 ' + whole + ' 株計算改變的數量，再' + (increase ? '加回原有數量。' : '從原有數量減去。'),
    explain: '改變了 ' + whole + ' × ' + p + '% = ' + part + '（株）。現在有 ' +
      whole + (increase ? ' + ' : ' − ') + part + ' = ' + answer + '（株）。' };
}

const pools = [
  [[15, 24, 38, 45, 62, 73, 86], [7, 19, 31, 53, 67, 89, 95], [0, 100]]
    .map(group => group.map(gridTask)),
  [
    [5, 12, 36, 48, 67, 95, 122].map(p => conversionTask('percentToDecimal', p)),
    [6, 15, 32, 49, 71, 84, 135].map(p => conversionTask('decimalToPercent', p)),
    fractions.map(([n, d]) => conversionTask('fractionToPercent', 100 * n / d, n, d)),
    fractions.map(([n, d]) => conversionTask('percentToFraction', 100 * n / d, n, d))
  ],
  ['rate', 'part', 'increase', 'decrease'].map(kind => [20, 40, 60, 80, 120, 160, 200]
    .flatMap(whole => [10, 15, 20, 25, 30, 35, 40, 55, 60, 65, 75].map(p => supplyTask(kind, whole, p)))
    .filter(task => new Set(task.choices).size === 3))
];

function assemble(random = Math.random) {
  return pools.flatMap(stage => stage.map(pool => {
    const task = pool[Math.floor(random() * pool.length)];
    return task.choices ? { ...task, choices: shuffle(task.choices, random) } : task;
  }));
}

function planOperation(task) {
  if (task.stage === 0) {
    return { items: [task.answer], object: '閥門', target: '水管接口', title: '裝上閥門', verb: '接到', moved: 0 };
  }
  if (task.stage === 1) {
    return { items: [task.answer], object: '種子箱', target: '碼頭貨區', title: '把種子箱送到碼頭', verb: '放到', moved: 0 };
  }
  const outbound = task.kind !== 'increase';
  const batches = task.part >= 30 ? 3 : 2;
  const base = Math.floor(task.part / batches);
  const items = Array.from({ length: batches }, (_, i) => base + (i < task.part % batches ? 1 : 0));
  return { items, total: task.part, object: '花苗盤', target: outbound ? '裝船區' : '種植區',
    title: outbound ? '把花苗運到裝船區' : '把新花苗放入種植區',
    verb: '放到', outbound, moved: 0, quantity: 0 };
}
