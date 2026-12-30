// Append one key and value per token. Earlier causal outputs cannot change.
function decodeSteps(example, temperature = 1) {
  const row = typeof module === 'undefined' ? attentionRow : require('./model.js');
  const cache = { q: example.q, k: [], v: [] };
  let cachedDots = 0, fullDots = 0, cacheScalars = 0;

  return example.tokens.map((_, i) => {
    cache.k.push(example.k[i]);
    cache.v.push(example.v[i]);
    cacheScalars += example.k[i].length + example.v[i].length;
    const size = cache.k.length;
    const { weights, output } = row(cache, i, true, temperature);

    // Recomputing this prefix visits rows of length 1 through size.
    // Count only query-key pairs allowed by the causal mask.
    cachedDots += size;
    fullDots += size * (size + 1) / 2;
    return { size, weights, output, cachedDots, fullDots, cacheScalars };
  });
}

if (typeof module !== 'undefined') module.exports = decodeSteps;
