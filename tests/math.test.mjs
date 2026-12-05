import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const file = new URL('../src/math.js', import.meta.url);
const { pools, assemble, planOperation } = runInNewContext(readFileSync(file, 'utf8') + '\n({ pools, assemble, planOperation })');
const tasks = pools.flat(2);

function ratio(label) {
  const match = String(label).match(/^(\d+)(?:\.(\d+)|\/(\d+))?(%)?$/);
  assert.ok(match, 'unexpected label ' + label);
  const [, whole, digits, denominator, percent] = match;
  const numerator = digits ? BigInt(whole + digits) : BigInt(whole);
  const scale = digits ? 10n ** BigInt(digits.length) : BigInt(denominator || 1);
  return [numerator, scale * (percent ? 100n : 1n)];
}

function equalsRatio(a, b) {
  return a[0] * b[1] === a[1] * b[0];
}

test('exhaustive independent ratio and unit checks for ' + tasks.length + ' available tasks', () => {
  const kinds = new Set();
  for (const item of tasks) {
    kinds.add(item.kind);
    assert.ok(item.hint.length > 8 && item.explain.length > 8);
    if (item.kind === 'grid') {
      const p = Number(item.prompt.match(/(\d+)%/)[1]);
      assert.ok(p >= 0 && p <= 100);
      assert.equal(item.answer, p);
      assert.equal(item.unit, '格');
      continue;
    }

    assert.equal(new Set(item.choices).size, 3);
    let valid;
    if (item.stage === 1) {
      const given = item.prompt.match(/\d+(?:[./]\d+)?%?/)[0];
      valid = item.choices.filter(label => equalsRatio(ratio(given), ratio(label)));
      if (item.kind === 'percentToFraction') {
        const [n, d] = ratio(item.answer);
        for (let divisor = 2n; divisor <= n && divisor <= d; divisor++) {
          assert.ok(n % divisor || d % divisor, 'fraction must be irreducible');
        }
      }
    } else {
      const [givenWhole, givenSecond] = item.prompt.match(/\d+/g).map(Number);
      assert.ok(givenWhole >= 20 && givenWhole <= 200);
      assert.ok(item.choices.every(n => Number.isInteger(n) && n > 0));
      if (item.kind === 'rate') {
        assert.equal(item.unit, '%');
        valid = item.choices.filter(n => n * givenWhole === givenSecond * 100);
      } else {
        assert.equal(item.unit, '株');
        const direction = { part: 0, increase: 1, decrease: -1 }[item.kind];
        valid = item.choices.filter(n => n * 100 === givenWhole * (direction ? 100 + direction * givenSecond : givenSecond));
      }
    }
    assert.deepEqual(Array.from(valid), [item.answer]);
  }
  assert.equal(kinds.size, 9);
  assert.ok(tasks.some(item => item.kind === 'grid' && item.answer === 0));
  assert.ok(tasks.some(item => item.kind === 'grid' && item.answer === 100));
  assert.ok(tasks.some(item => item.stage === 1 && item.p > 100));
});

test('assembly covers all objectives and answer positions over 1000 seeded rounds', () => {
  const positions = [new Set(), new Set(), new Set(), new Set(), new Set(), new Set(), new Set(), new Set()];
  let seed = 189;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let round = 0; round < 1000; round++) {
    const items = assemble(random);
    assert.deepEqual(Array.from(items, item => item.stage), [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2]);
    items.slice(3).forEach((item, index) => positions[index].add(item.choices.indexOf(item.answer)));
  }
  positions.forEach(seen => assert.deepEqual([...seen].sort(), [0, 1, 2]));
});

test('3D cargo preserves the exact result, units and direction for every available task', () => {
  for (const task of tasks) {
    const job = planOperation(task);
    assert.equal(job.moved, 0);
    if (task.stage < 2) {
      assert.deepEqual([...job.items], [task.answer]);
      continue;
    }
    const expected = task.kind === 'rate' ? task.part : task.kind === 'part' ?
      task.answer : Math.abs(task.answer - task.whole);
    assert.equal(job.total, expected);
    assert.equal(job.items.reduce((sum, n) => sum + n, 0), expected);
    assert.ok(job.items.every(n => Number.isInteger(n) && n >= 1));
    assert.ok([2, 3].includes(job.items.length));
    assert.equal(job.outbound, task.kind !== 'increase');
  }
});
