const canvas = document.querySelector('#harbour');
const paint = canvas.getContext('2d');

function polygon(points, color) {
  paint.beginPath();
  points.forEach(([x, y], i) => i ? paint.lineTo(x, y) : paint.moveTo(x, y));
  paint.closePath();
  paint.fillStyle = color;
  paint.fill();
}

function oval(x, y, rx, ry, color) {
  paint.beginPath();
  paint.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  paint.fillStyle = color;
  paint.fill();
}

function stroke(points, color, width = 2) {
  paint.beginPath();
  points.forEach(([x, y], i) => i ? paint.lineTo(x, y) : paint.moveTo(x, y));
  paint.strokeStyle = color;
  paint.lineWidth = width;
  paint.lineJoin = 'round';
  paint.lineCap = 'round';
  paint.stroke();
}

function isoTile(x, y, rx, ry, depth, top, left, right) {
  polygon([[x - rx, y], [x, y + ry], [x, y + ry + depth], [x - rx, y + depth]], left);
  polygon([[x, y + ry], [x + rx, y], [x + rx, y + depth], [x, y + ry + depth]], right);
  polygon([[x - rx, y], [x, y - ry], [x + rx, y], [x, y + ry]], top);
}

function pine(x, y, size, bright) {
  oval(x + size * .16, y + 3, size * .48, size * .14, '#274e3d60');
  stroke([[x, y], [x, y - size * .5]], '#6d6040', Math.max(2, size * .09));
  for (let i = 0; i < 3; i++) {
    const h = y - size * (.26 + i * .18);
    const r = size * (.43 - i * .07);
    polygon([[x - r, h], [x, h - size * .55], [x + r, h], [x, h + size * .12]], bright ? '#63935b' : '#477663');
    polygon([[x, h - size * .55], [x + r, h], [x, h + size * .12]], bright ? '#46734e' : '#3b6254');
  }
}

function shed(x, y) {
  isoTile(x, y + 14, 66, 29, 14, '#ddbd8d', '#9a7759', '#c19a6c');
  polygon([[x - 47, y + 4], [x, y + 27], [x, y - 29], [x - 47, y - 51]], '#e6c994');
  polygon([[x, y + 27], [x + 50, y + 4], [x + 50, y - 50], [x, y - 29]], '#b89c78');
  polygon([[x - 54, y - 45], [x - 27, y - 85], [x + 27, y - 61], [x, y - 20]], '#d48755');
  polygon([[x - 27, y - 85], [x + 24, y - 107], [x + 62, y - 51], [x + 27, y - 61]], '#e8a16a');
  polygon([[x, y - 20], [x + 27, y - 61], [x + 62, y - 51], [x + 50, y - 44]], '#8d674f');
  polygon([[x + 12, y + 21], [x + 30, y + 13], [x + 30, y - 10], [x + 12, y - 2]], '#546b57');
  polygon([[x - 38, y - 24], [x - 15, y - 13], [x - 15, y - 3], [x - 38, y - 14]], '#587e78');
}

function marker(x, y, stage, current, count) {
  const color = stage < count ? '#b5df8b' : stage === current ? '#e5f58f' : '#e1e9cb';
  stroke([[x, y + 11], [x, y - 9]], '#213f37', 5);
  oval(x, y - 18, 17, 17, '#244638');
  oval(x, y - 19, 14, 14, color);
  paint.textAlign = 'center';
  paint.textBaseline = 'middle';
  paint.font = 'bold 15px system-ui';
  paint.fillStyle = '#1d392d';
  paint.fillText(String(stage + 1), x, y - 18);
}

function drawHarbour(current, completed) {
  if (!paint) return;
  const water = paint.createLinearGradient(0, 0, 835, 960);
  water.addColorStop(0, '#8cba9c');
  water.addColorStop(.34, '#59978b');
  water.addColorStop(.72, '#397c76');
  water.addColorStop(1, '#245851');
  paint.fillStyle = water;
  paint.fillRect(0, 0, 900, 960);
  let seed = 5149;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  polygon([[0, 0], [900, 0], [900, 135], [817, 120], [767, 148], [721, 127], [634, 140],
    [554, 95], [485, 106], [393, 58], [324, 69], [279, 25], [0, 95]], '#718d6d');
  polygon([[0, 0], [900, 0], [900, 67], [833, 54], [779, 89], [708, 85], [659, 99],
    [535, 50], [468, 68], [361, 16], [231, 39], [0, 65]], '#90ad85');
  for (let i = 0; i < 175; i++) {
    const x = 880 * random() + 10;
    const y = 150 + 710 * random();
    const length = 6 + 27 * random();
    stroke([[x, y], [x + length, y - 1]], i % 3 ? '#d4ead02a' : '#d5f2d64d', i % 4 ? 1.5 : 3);
  }

  // The three distinct terraces stay aligned with their labels as the garden grows.
  oval(428, 646, 343, 124, '#1a534b68');
  const edge = [[127, 447], [270, 354], [425, 307], [584, 365], [749, 456],
    [778, 530], [713, 626], [551, 711], [404, 723], [244, 663], [132, 568], [107, 507]];
  polygon(edge.map(([x, y]) => [x, y + 33]), '#8b9872');
  polygon(edge, '#c6c28b');
  polygon([[148, 467], [280, 379], [425, 335], [584, 389], [730, 474],
    [754, 526], [698, 602], [543, 683], [410, 695], [257, 640], [154, 552], [131, 504]], '#84a76c');
  stroke([[152, 550], [255, 643], [406, 699], [546, 689], [703, 609], [757, 532]], '#d7d1a1', 6);
  stroke([[181, 493], [291, 556], [397, 531], [513, 570], [625, 519], [687, 532]], '#c7bd8e', 18);
  stroke([[181, 488], [291, 549], [397, 526], [513, 563], [625, 513], [687, 527]], '#e6d1a2', 9);

  // Boardwalks and the seed shed.
  polygon([[145, 521], [176, 542], [85, 612], [53, 592]], '#b48b67');
  polygon([[53, 592], [85, 612], [85, 624], [53, 604]], '#795a4d');
  for (let i = 0; i < 9; i++) {
    stroke([[59 + i * 10, 588 - i * 7], [88 + i * 10, 605 - i * 7]], '#e3b687', 3);
  }
  shed(293, 559);
  for (let i = 0; i < 4; i++) {
    isoTile(224 + i * 19, 582 + i * 9, 11, 6, 9,
      completed >= 2 ? '#d5b66d' : '#b99268', '#846853', '#9b7658');
  }

  // Irrigation plate with visible channels.
  isoTile(407, 423, 128, 59, 19, '#548375', '#446953', '#3d675b');
  isoTile(407, 417, 118, 53, 0, completed >= 1 ? '#8ebc96' : '#9bac87', '#446953', '#446953');
  for (let i = 1; i < 9; i++) {
    stroke([[290 + i * 13, 417 - i * 5.9], [407 + i * 13, 470 - i * 5.9]],
      completed >= 1 ? '#d9f0d3' : '#d3d9b0', 2);
    stroke([[290 + i * 13, 417 + i * 5.9], [407 + i * 13, 364 + i * 5.9]],
      completed >= 1 ? '#d9f0d3' : '#d3d9b0', 2);
  }
  stroke([[496, 459], [530, 478], [530, 493], [574, 516]],
    completed >= 1 ? '#d5ecd0' : '#7c9474', 6);

  // Plant rows and the lookout rise.
  for (let row = 0; row < 4; row++) {
    const x = 596 + row * 21;
    const y = 555 + row * 16;
    isoTile(x, y, 54, 24, 4, '#756445', '#61573e', '#5d543d');
    for (let i = 0; i < 5; i++) {
      const px = x - 38 + i * 15;
      const py = y + 15 - i * 6;
      oval(px, py, 5, 2.7, '#434f35');
      if (completed >= 3 || (i + row) % 3 === 0) {
        stroke([[px, py], [px, py - 8]], '#adc67b', 2);
        oval(px - 3, py - 6, 4, 2.5, '#b0cb76');
        oval(px + 3, py - 10, 4, 2.8, completed >= 3 ? '#efd087' : '#719458');
      }
    }
  }
  [[237,438,44],[257,453,35],[203,456,28],[505,383,31],[536,402,44],[557,409,26],
    [694,489,29],[705,507,39],[712,549,27],[484,639,39],[513,648,48],
    [427,660,35],[406,668,28],[174,506,27],[148,515,38],[331,609,24]]
    .forEach(([x, y, size], i) => pine(x, y, size, i % 2));

  // Two small boats and their wakes.
  stroke([[199, 734], [136, 768], [86, 776]], '#d7f0d291', 3);
  stroke([[218, 737], [153, 780], [106, 790]], '#d7f0d25c', 2);
  polygon([[165, 747], [210, 716], [222, 723], [189, 751], [174, 754]], '#e6c89c');
  polygon([[173, 744], [207, 720], [215, 724], [190, 745]], '#a87155');
  polygon([[185, 737], [198, 726], [203, 729], [190, 740]], '#f4e0b4');
  stroke([[732, 336], [772, 314], [819, 305]], '#d7f0d27c', 2);
  polygon([[708, 351], [728, 328], [740, 330], [727, 350], [715, 357]], '#dfc7a1');

  marker(405, 419, 0, current, completed);
  marker(304, 569, 1, current, completed);
  marker(627, 563, 2, current, completed);

  for (let i = 0; i < 5400; i++) {
    paint.fillStyle = i % 2 ? '#f7f4d314' : '#183d3416';
    paint.fillRect(random() * 900, random() * 960, 1 + random() * 2, 1);
  }
}
