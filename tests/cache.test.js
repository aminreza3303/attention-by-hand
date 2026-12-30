const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const attentionRow = require('../docs/model.js');
const decodeSteps = require('../docs/cache.js');

const script = name => readFileSync(require.resolve('../docs/' + name), 'utf8');
const browser = vm.createContext({ window: {} });
vm.runInContext(script('example.js'), browser);
const example = structuredClone(browser.window.EXAMPLE);

test('cached prefixes match full causal attention at all 56 slider settings', () => {
  for (let tick = 5; tick <= 60; tick++) {
    const temperature = tick / 20;
    const steps = decodeSteps(example, temperature);
    assert.equal(steps.length, example.tokens.length);
    steps.forEach(({ size, weights, output }, i) => {
      const full = attentionRow(example, i, true, temperature);
      assert.equal(size, i + 1);
      assert.deepEqual(weights, full.weights.slice(0, size));
      assert.deepEqual(output, full.output);
    });
  }
});

test('both cumulative dot counts exclude masked positions', () => {
  const steps = decodeSteps(example);
  assert.deepEqual(steps.map(s => s.cachedDots), [1, 3, 6, 10, 15]);
  assert.deepEqual(steps.map(s => s.fullDots), [1, 4, 10, 20, 35]);
});

test('storage counts each key and value once, even when their widths differ', () => {
  const counts = data => decodeSteps(data).map(s => s.cacheScalars);
  assert.deepEqual(counts(example), [4, 8, 12, 16, 20]);
  const wider = { ...example, v: example.v.map(value => [...value, 1]) };
  assert.deepEqual(counts(wider), [5, 10, 15, 20, 25]);
});

test('decoding keeps the input intact and each call owns its results', () => {
  const data = structuredClone(example);
  const first = decodeSteps(data);
  const second = decodeSteps(data, 1);
  assert.deepEqual(first, second);
  first[0].weights[0] = 0;
  first[0].output[0] = 99;
  assert.equal(second[0].weights[0], 1);
  assert.deepEqual(second[0].output, example.v[0]);
  assert.deepEqual(data, example);
});

test('classic scripts score just the newest query with the growing cache', () => {
  vm.runInContext(script('model.js'), browser);
  const original = browser.attentionRow;
  const calls = [];
  browser.attentionRow = (cache, i, causal, temperature) => {
    calls.push([i, cache.k.length, cache.v.length, causal, temperature]);
    return original(cache, i, causal, temperature);
  };
  vm.runInContext(script('cache.js'), browser);
  const steps = browser.decodeSteps(browser.window.EXAMPLE, 0.75);
  assert.deepEqual(calls, example.tokens.map((_, i) => [i, i + 1, i + 1, true, 0.75]));
  assert.deepEqual(structuredClone(steps), decodeSteps(example, 0.75));
});
