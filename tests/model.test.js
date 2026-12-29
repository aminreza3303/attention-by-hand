const test = require('node:test');
const assert = require('node:assert/strict');
const row = require('../docs/model.js');
global.window = {};
require('../docs/example.js');
const data = window.EXAMPLE;

for (const mode of ['masked', 'open']) {
  test(mode + ' attention matches Python at every position', () => {
    data.tokens.forEach((_, i) => {
      const result = row(data, i, mode === 'masked', 1);
      const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-12, x + ' differs from ' + y);
      result.weights.forEach((p, j) => near(p, data[mode].weights[i][j]));
      result.output.forEach((x, j) => near(x, data[mode].outputs[i][j]));
    });
  });
}

test('all slider settings keep the causal distribution normalized', () => {
  for (let tick = 5; tick <= 60; tick++) {
    data.tokens.forEach((_, i) => {
      const { weights } = row(data, i, true, tick / 20);
      assert.ok(weights.slice(i + 1).every(p => p === 0));
      assert.ok(Math.abs(weights.reduce((a, b) => a + b) - 1) < 1e-12);
    });
  }
});

const { readExperiment, experimentLink } = require('../docs/share.js');
const read = hash => readExperiment(hash, data.tokens.length);

test('the default experiment has a short public URL with no private context', () => {
  const defaults = { selected: 2, causal: true, temperature: 1, trace: false };
  assert.deepEqual(read(''), defaults);
  assert.equal(experimentLink(read('#utm_source=private&mask=1&q=3&t=1&trace=0')),
    'https://aminreza3303.github.io/attention-by-hand/');
  assert.equal(experimentLink(read('#trace=1&t=0.5&mask=0&q=3&other=private')),
    'https://aminreza3303.github.io/attention-by-hand/#q=3&mask=0&t=0.5&trace=1');
});

test('share links round-trip all word positions, slider settings, masks and traces', () => {
  data.tokens.forEach((_, selected) => {
    for (let tick = 5; tick <= 60; tick++) {
      for (const causal of [false, true]) {
        for (const trace of [false, true]) {
          const state = { selected, causal, temperature: tick / 20, trace };
          assert.deepEqual(read(new URL(experimentLink(state)).hash), state);
        }
      }
    }
  });
});

test('invalid or ambiguous parameters fall back independently', () => {
  for (const q of ['0', '6', '1.1', 'Infinity', '-1', '', '1&q=2']) {
    assert.deepEqual(read('#q=' + q + '&mask=0'), { ...read(''), causal: false });
  }
  for (const t of ['0.24', '3.05', '0.27', 'nan', '5e-1', '0x2', '', '0.5&t=2']) {
    assert.deepEqual(read('#t=' + t + '&trace=1'), { ...read(''), trace: true });
  }
  assert.deepEqual(read('#mask=0&mask=1&trace=1&trace=0'), read(''));
  assert.deepEqual(read('#mask=off&trace=yes'), read(''));
});
