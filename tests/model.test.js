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
