// One row of scaled dot-product attention for the five-word experiment.
function attentionRow({ q, k, v }, i, causal, temperature) {
  const dots = k.map(key => key.reduce((sum, x, d) => sum + x * q[i][d], 0));
  const scores = dots.map((dot, j) =>
    causal && j > i ? -Infinity : dot / Math.sqrt(q[i].length) / temperature);
  const max = Math.max(...scores);
  const exp = scores.map(s => Math.exp(s - max));
  const total = exp.reduce((a, b) => a + b, 0);
  const weights = exp.map(x => x / total);
  const parts = v.map((vec, j) => vec.map(x => x * weights[j]));
  const output = v[0].map((_, d) => parts.reduce((sum, row) => sum + row[d], 0));
  return { dots, scores, weights, parts, output };
}

if (typeof module !== 'undefined') module.exports = attentionRow;
