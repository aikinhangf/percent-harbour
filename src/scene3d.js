import {
  AmbientLight, BoxGeometry, BufferGeometry, CircleGeometry, Color, ConeGeometry,
  CylinderGeometry, DirectionalLight, DoubleSide, EdgesGeometry, ExtrudeGeometry, Group,
  LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  OrthographicCamera, Plane, PlaneGeometry, Raycaster, Scene, Shape, SphereGeometry,
  TorusGeometry, Vector2, Vector3, WebGLRenderer
} from 'three';

const colours = {
  water: '#478a83', foam: '#b1d6b7', sand: '#eee0ad', grass: '#88ac65',
  soil: '#806249', wood: '#bc895f', shade: '#5b694f', cream: '#f7e8bb',
  green: '#526f41', leaf: '#9dbe66', dark: '#253e34',
  blank: '#ccd5a8', cell: '#67b3a0', watered: '#4fc1b5',
  blue: '#71c8ba', brass: '#f7ca69', coral: '#d38e63'
};

const workY = 1.19;
const board = { x: -1.1, z: -3.53, step: .44 };
const points = [
  [[2.7, -.1], [-4.25, -3.65]],
  [[-6.6, .04], [-3.1, 5.25]],
  [[3.0, 5.28], [7.2, 2.44]]
];

export function mountHarbour(canvas, labels, onAction) {
  const scene = new Scene();
  scene.background = new Color(colours.water);
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 100);
  const materials = new Map();
  const boxShape = new BoxGeometry(1, 1, 1);
  const rings = new TorusGeometry(.56, .075, 7, 28);
  const sphere = new SphereGeometry(1, 8, 6);
  const edge = new LineBasicMaterial({ color: '#faedb2' });
  const ray = new Raycaster();
  const pointer = new Vector2();
  const plane = new Plane(new Vector3(0, 1, 0), -workY);
  const boardPlane = new Plane(new Vector3(0, 1, 0), -1.46);
  const worldPoint = new Vector3();
  const proj = new Vector3();
  const invisible = new MeshBasicMaterial({ visible: false, side: DoubleSide });

  function mat(key) {
    if (!materials.has(key)) materials.set(key, new MeshStandardMaterial({
      color: colours[key] || key, roughness: .83
    }));
    return materials.get(key);
  }

  function mesh(geometry, key, x, y, z, parent = scene) {
    const item = new Mesh(geometry, mat(key));
    item.position.set(x, y, z);
    parent.add(item);
    return item;
  }

  function block(x, y, z, w, h, depth, key, parent) {
    const item = mesh(boxShape, key, x, y, z, parent);
    item.scale.set(w, h, depth);
    return item;
  }

  function lineOutline(item) {
    const outline = new LineSegments(new EdgesGeometry(item.geometry), edge);
    item.add(outline);
    return outline;
  }

  function tilePath(x, z, count, angle = 0) {
    for (let i = 0; i < count; i++) {
      const flag = block(x + i * .59 * Math.cos(angle), 1.023, z + i * .59 * Math.sin(angle), .55, .055, .76,
        i % 2 ? '#d5c990' : '#ddd299');
      flag.rotation.y = -angle;
    }
  }

  scene.add(new AmbientLight('#d9e1bb', 2.1));
  const sun = new DirectionalLight('#fff2ca', 2.7);
  sun.position.set(-8, 15, 4);
  scene.add(sun);

  const water = mesh(new PlaneGeometry(150, 150), 'water', 0, -.09, 0);
  water.rotation.x = -Math.PI / 2;

  let seed = 207;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const wavePoints = [];
  for (let i = 0; i < 430; i++) {
    const x = 66 * random() - 33;
    const z = 58 * random() - 29;
    const length = .12 + random() * 1.3;
    wavePoints.push(new Vector3(x, -.035, z), new Vector3(x + length, -.035, z - length * .19));
  }
  scene.add(new LineSegments(new BufferGeometry().setFromPoints(wavePoints),
    new LineBasicMaterial({ color: colours.foam, transparent: true, opacity: .32 })));

  const rim = [[-9.4, 5.08], [-10.1, 1.26], [-8.4, -3.3], [-5.37, -5.98], [-1.46, -7.35],
    [2.21, -7.2], [6.52, -5.05], [9.1, -1.16], [9.8, 2.03], [8, 5.61],
    [4.46, 7.38], [-1.5, 7.85], [-5.75, 6.99]];
  function island(scale, height, key) {
    const land = new Shape();
    rim.forEach(([x, z], i) => land[i ? 'lineTo' : 'moveTo'](x * scale, -z * scale));
    land.closePath();
    const item = mesh(new ExtrudeGeometry(land, { depth: height, bevelEnabled: false }), key, 0, 0, 0);
    item.rotation.x = -Math.PI / 2;
  }
  const shadow = mesh(new CircleGeometry(1, 32), '#397d78', .25, .005, .42);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(10.2, 8.15, 1);
  island(1, .68, 'sand');
  island(.944, 1, 'grass');

  tilePath(-7.0, .48, 17);
  tilePath(-4.61, 1, 8, .98);
  tilePath(2.6, .69, 8, .60);

  const trunk = new CylinderGeometry(.11, .18, .97, 7);
  const canopy = new ConeGeometry(.64, 1.52, 7);
  function tree(x, z, scale) {
    const group = new Group();
    scene.add(group);
    group.position.set(x, 1, z);
    group.scale.setScalar(scale);
    mesh(trunk, 'soil', 0, .48, 0, group);
    mesh(canopy, 'green', 0, 1.25, 0, group);
    mesh(canopy, 'leaf', 0, 1.93, 0, group).scale.setScalar(.74);
  }
  [[-7.8,-1.1],[-7.1,-2.8],[-6.5,-3.5],[-5.9,-4.0],[-4.7,-5.0],[-3.8,-5.8],
    [2.9,-5.6],[3.7,-5.1],[4.1,-4.5],[6.1,-3.8],[6.7,-2.9],[7.2,-2.3],
    [8.3,.7],[7.6,4.7],[6.2,5.58],[1.6,5.92],[.92,6.18],[-1.0,6.65],
    [-6.5,4.99],[-7.36,4.85],[-8,3.98],[-8.55,3.6]].forEach(([x,z]) => tree(x, z, .58 + random() * .55));

  function building(x, z) {
    block(x, 1.065, z, 2.84, .13, 2.2, 'wood');
    block(x, 1.73, z, 2.5, 1.28, 1.9, 'cream');
    const roof = new Shape();
    roof.moveTo(-1.54, 0); roof.lineTo(0, .9); roof.lineTo(1.54, 0); roof.closePath();
    mesh(new ExtrudeGeometry(roof, { depth: 2.18, bevelEnabled: false }), 'coral', x, 2.37, z - 1.09);
    block(x + .55, 1.6, z + .965, .56, 1, .05, 'dark');
    block(x - .62, 1.82, z + .967, .57, .42, .07, 'blue');
    block(x - 1.254, 1.81, z + .15, .055, .36, .55, 'blue');
  }
  building(-5.8, 3.13);
  building(5.6, -2.35);
  for (let i = 0; i < 12; i++) {
    block(-4.0, .41, 6.0 + i * .26, 2.0, .15, .238, i % 2 ? 'wood' : '#c59465');
    if (i % 3 === 0) {
      block(-4.9, .36, 6.0 + i * .26, .10, .73, .10, 'soil');
      block(-3.1, .36, 6.0 + i * .26, .10, .73, .10, 'soil');
    }
  }

  function boat(x, z, rotation) {
    const holder = new Group();
    scene.add(holder);
    holder.position.set(x, .13, z);
    holder.rotation.y = rotation;
    const hull = new Shape();
    hull.moveTo(-.6, -.9); hull.quadraticCurveTo(0,-1.75,.6,-.9); hull.lineTo(.67,.94);
    hull.lineTo(-.67,.94); hull.closePath();
    const base = mesh(new ExtrudeGeometry(hull, { depth: .17, bevelEnabled: false }), 'cream', 0, .02, 0, holder);
    base.rotation.x = -Math.PI / 2;
    block(0, .2, -.19, .91, .14, 1.15, 'coral', holder);
    block(0, .3, .35, .9, .08, .19, 'cream', holder);
  }
  boat(-6.4, 8.0, .28);
  boat(9.9, -4.4, -.44);

  block(board.x, 1.19, board.z, 4.83, .37, 4.83, 'shade');
  block(board.x, 1.405, board.z, 4.54, .09, 4.54, 'green');
  const cells = Array.from({ length: 100 }, (_, i) => block(
    board.x + (i % 10 - 4.5) * board.step, 1.476, board.z + (Math.floor(i / 10) - 4.5) * board.step,
    .405, .071, .405, 'blank'
  ));
  const pipe = new CylinderGeometry(.12, .12, 1, 8);
  const channel = mesh(pipe, 'shade', -4.07, 1.25, -3.64);
  channel.scale.y = 1.85;
  channel.rotation.z = Math.PI / 2;

  const beds = [];
  const stalk = new CylinderGeometry(.04, .046, .48, 6);
  function plant(parent, x, y, z, bloom) {
    mesh(stalk, 'green', x, y + .22, z, parent);
    const leaf = mesh(sphere, 'leaf', x - .1, y + .23, z, parent);
    leaf.scale.set(.16, .062, .093);
    leaf.rotation.z = -.38;
    const flower = mesh(sphere, bloom, x + .015, y + .44, z, parent);
    flower.scale.set(.13, .09, .13);
    return flower;
  }
  for (let row = 0; row < 4; row++) {
    block(5.64, 1.09, .91 + row * .73, 3.64, .23, .59, 'soil');
    for (let i = 0; i < 8; i++) {
      const holder = new Group();
      holder.position.set(4.12 + i * .43, 1.2, .91 + row * .73);
      scene.add(holder);
      plant(holder, 0, 0, 0, row % 2 ? 'brass' : 'coral');
      beds.push(holder);
    }
  }

  function makeCrate() {
    const holder = new Group();
    block(0, .28, 0, 1.13, .52, .93, 'wood', holder);
    for (const x of [-.43, .43]) block(x, .55, 0, .11, .065, .94, 'cream', holder);
    block(0, .57, 0, .54, .08, .57, 'brass', holder);
    return holder;
  }
  const restoredCrates = Array.from({ length: 4 }, (_, i) => {
    const crate = makeCrate();
    crate.scale.setScalar(.74);
    crate.position.set(-5.46 + i * .44, 1.0 + (i % 2) * .47, 5.09 - (i % 2) * .16);
    scene.add(crate);
    return crate;
  });

  function makeTray() {
    const holder = new Group();
    block(0, .11, 0, 1.29, .2, 1.06, 'brass', holder);
    block(0, .215, 0, 1.11, .018, .87, 'soil', holder);
    for (const x of [-.34, .34]) for (const z of [-.29, .29]) plant(holder, x, .20, z, 'brass');
    return holder;
  }

  function makeValve() {
    const holder = new Group();
    const stem = mesh(pipe, 'wood', 0, .18, 0, holder);
    stem.scale.y = .34;
    const handle = mesh(rings, 'brass', 0, .48, 0, holder);
    handle.scale.setScalar(.83);
    handle.rotation.x = Math.PI / 2;
    block(0, .47, 0, .91, .11, .12, 'brass', holder);
    block(0, .47, 0, .12, .11, .91, 'brass', holder);
    block(0, .115, 0, .75, .15, .64, 'wood', holder);
    return holder;
  }

  const installed = makeValve();
  installed.position.set(points[0][1][0], workY, points[0][1][1]);
  scene.add(installed);
  const dock = new Group();
  scene.add(dock);
  const landing = block(0, .01, 0, 1.82, .10, 1.66, 'dark', dock);
  lineOutline(landing);
  const outline = mesh(rings, 'brass', 0, .12, 0, dock);
  outline.rotation.x = Math.PI / 2;
  outline.scale.setScalar(1.19);

  const cargo = new Group();
  const models = [makeValve(), makeCrate(), makeTray()];
  cargo.add(...models);
  const hitBox = new Mesh(boxShape, invisible);
  hitBox.position.y = .37;
  hitBox.scale.set(1.73, 1.04, 1.67);
  cargo.add(hitBox);
  scene.add(cargo);

  const effect = new Group();
  scene.add(effect);
  const sparks = Array.from({ length: 13 }, () => mesh(sphere, 'brass', 0, 0, 0, effect));
  effect.visible = false;
  let burst = 0;
  let width = 1;
  let height = 1;
  let angle = .43;
  let elevation = .98;
  let frame = 0;
  let gesture = null;
  let active = -1;
  let filled = 0;
  let waterOn = false;
  let crateCount = 0;
  let plantCount = 6;
  let job = null;
  let picked = false;
  let keyboardMove = false;

  const home = new Vector3();
  const goal = new Vector3();
  const centre = new Vector3();

  function locateLabel(el, point, lift, show) {
    el.hidden = !show;
    if (!show) return;
    proj.copy(point);
    proj.y += lift;
    proj.project(camera);
    el.style.left = (proj.x + 1) * width / 2 + 'px';
    el.style.top = (1 - proj.y) * height / 2 + 'px';
  }

  function draw(now) {
    frame = 0;
    if (document.hidden || !width || !height) return;
    if (job) centre.copy(home).lerp(goal, .5);
    else centre.set(0, .45, .05);
    const aspect = width / height;
    const landscape = width / height > 1.15;
    const viewWidth = job ? Math.max(12.8, aspect * 9.0) : Math.max(22.8, aspect * 17.0);
    const viewHeight = viewWidth / aspect;
    const verticalShift = !job && !landscape ? viewHeight * .055 : job ? viewHeight * .03 : 0;
    camera.left = -viewWidth / 2;
    camera.right = viewWidth / 2;
    camera.top = viewHeight / 2 + verticalShift;
    camera.bottom = -viewHeight / 2 + verticalShift;
    camera.position.set(centre.x + 29 * Math.cos(elevation) * Math.sin(angle), centre.y + 29 * Math.sin(elevation),
      centre.z + 29 * Math.cos(elevation) * Math.cos(angle));
    camera.lookAt(centre);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    if (effect.visible) {
      const elapsed = Math.max(0, (now - burst) / 650);
      effect.visible = elapsed < 1;
      if (effect.visible) {
        sparks.forEach((particle, i) => {
          const direction = Math.PI * 2 * i / sparks.length;
          particle.position.set(Math.cos(direction) * elapsed * 1.48, .18 + Math.sin(elapsed * Math.PI) * 1.25,
            Math.sin(direction) * elapsed * 1.48);
          particle.scale.setScalar((1 - elapsed) * .105);
        });
        invalidate();
      }
    }

    renderer.render(scene, camera);
    locateLabel(labels.cargo, cargo.position, .39, !!job && cargo.visible);
    locateLabel(labels.target, dock.position, .02, !!job && dock.visible);
  }

  function invalidate() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.55));
    renderer.setSize(width, height, false);
    invalidate();
  }

  function paintBoard() {
    const colour = waterOn ? 'watered' : 'cell';
    cells.forEach((item, i) => { item.material = mat(i < filled ? colour : 'blank'); });
    installed.visible = waterOn;
    channel.material = mat(waterOn && filled > 0 ? 'watered' : 'shade');
    invalidate();
  }

  function update(map) {
    if (active !== map.stage && map.stage === 0) {
      angle = .12;
      elevation = 1.18;
    }
    active = map.stage;
    crateCount = map.crates;
    plantCount = map.plants;
    filled = map.cells;
    waterOn = map.watered;
    restoredCrates.forEach((item, i) => { item.visible = i < crateCount; });
    beds.forEach((item, i) => { item.visible = i < plantCount; });
    paintBoard();
  }

  function setCells(value) {
    filled = value;
    waterOn = false;
    paintBoard();
  }

  function setJob(spec) {
    const previous = job;
    if (gesture) cancel();
    job = spec;
    picked = false;
    keyboardMove = false;
    cargo.visible = !!job?.label;
    dock.visible = !!job?.label;
    if (job) {
      const pair = points[job.stage];
      const [start, end] = job.outbound ? [pair[1], pair[0]] : pair;
      home.set(start[0], workY, start[1]);
      goal.set(end[0], workY, end[1]);
      if (!previous) {
        angle = job.stage === 0 ? .05 : -.08;
        elevation = 1.06;
      }
      cargo.position.copy(home);
      dock.position.copy(goal);
      models.forEach((model, i) => { model.visible = i === job.stage; });
      labels.cargo.textContent = job.label || '';
      labels.target.textContent = job.destination;
    }
    invalidate();
  }

  function markDrop() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    effect.position.copy(goal);
    effect.visible = true;
    burst = performance.now();
    invalidate();
  }

  function pick() {
    if (!job?.label || picked) return;
    picked = true;
    onAction('pick');
  }

  function drop() {
    if (!job?.label || !picked) return;
    markDrop();
    onAction('drop');
  }

  function resetCargo() {
    picked = false;
    keyboardMove = false;
    cargo.position.copy(home);
    onAction('miss');
    invalidate();
  }

  function rotate(amount) {
    angle += amount;
    invalidate();
  }

  function aim(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(2 * (event.clientX - rect.left) / rect.width - 1,
      1 - 2 * (event.clientY - rect.top) / rect.height);
    ray.setFromCamera(pointer, camera);
  }

  function boardIndex() {
    const hit = ray.ray.intersectPlane(boardPlane, worldPoint);
    if (!hit) return null;
    const x = Math.floor((hit.x - board.x) / board.step + 5);
    const z = Math.floor((hit.z - board.z) / board.step + 5);
    return x >= 0 && x < 10 && z >= 0 && z < 10 ? z * 10 + x + 1 : null;
  }

  function goalHit() {
    return !!ray.ray.intersectPlane(plane, worldPoint) &&
      Math.abs(worldPoint.x - goal.x) < 1.15 && Math.abs(worldPoint.z - goal.z) < 1.03;
  }

  function down(event) {
    if (gesture || !event.isPrimary || event.button !== 0) return;
    aim(event);
    let mode = 'orbit';
    let initial = filled;
    if (job?.label && ray.intersectObject(hitBox).length) {
      mode = 'cargo';
      pick();
    } else if (job?.label && picked && goalHit()) {
      mode = 'target';
    } else if (active === 0 && !job && !waterOn) {
      const index = boardIndex();
      if (index !== null) {
        mode = 'grid';
        onAction('grid', index);
      }
    }
    gesture = { mode, id: event.pointerId, x: event.clientX, y: event.clientY, initial, moved: false };
    canvas.setPointerCapture(event.pointerId);
  }

  function move(event) {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (Math.hypot(dx, dy) > 5) gesture.moved = true;
    aim(event);
    if (gesture.mode === 'cargo' && gesture.moved && ray.ray.intersectPlane(plane, worldPoint)) {
      cargo.position.copy(worldPoint);
      cargo.position.y = workY + .08;
      invalidate();
    } else if (gesture.mode === 'grid') {
      const index = boardIndex();
      if (index !== null) onAction('grid', index);
    } else if (gesture.mode === 'orbit') {
      angle -= dx * .006;
      elevation = Math.max(job ? .99 : .63, Math.min(1.39, elevation + dy * .005));
      gesture.x = event.clientX;
      gesture.y = event.clientY;
      invalidate();
    }
  }

  function up(event) {
    if (gesture?.id !== event.pointerId) return;
    const { mode, moved } = gesture;
    gesture = null;
    aim(event);
    if (mode === 'target' || (mode === 'cargo' && moved)) {
      if (goalHit()) drop();
      else resetCargo();
    }
  }

  function cancel() {
    if (!gesture) return;
    const { mode, id, initial } = gesture;
    gesture = null;
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    if (mode === 'cargo' || mode === 'target') resetCargo();
    if (mode === 'grid') onAction('grid', initial);
  }

  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('lostpointercapture', cancel);
  canvas.addEventListener('keydown', event => {
    const steps = { ArrowLeft: [-.54, 0], ArrowRight: [.54, 0], ArrowUp: [0, -.54], ArrowDown: [0, .54] };
    if (event.key === 'Enter' && job?.label) {
      event.preventDefault();
      if (!picked) pick();
      else if (keyboardMove && (Math.abs(cargo.position.x - goal.x) > 1.15 ||
        Math.abs(cargo.position.z - goal.z) > 1.03)) resetCargo();
      else drop();
    } else if (Object.hasOwn(steps, event.key)) {
      event.preventDefault();
      const [dx, dz] = steps[event.key];
      if (job?.label && picked) {
        keyboardMove = true;
        cargo.position.x = Math.max(-10, Math.min(10, cargo.position.x + dx));
        cargo.position.z = Math.max(-8, Math.min(8, cargo.position.z + dz));
        invalidate();
      } else {
        if (dx) rotate(dx * .24);
        else {
          elevation = Math.max(job ? .99 : .63, Math.min(1.39, elevation + dz * .16));
          invalidate();
        }
      }
    }
  });
  new ResizeObserver(resize).observe(canvas);
  document.addEventListener('visibilitychange', invalidate);
  setJob(null);
  resize();
  return { update, setCells, setJob, rotate, pick, drop, cancel };
}
