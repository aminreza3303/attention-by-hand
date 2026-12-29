// Use one-based word positions in URLs so the two occurrences of “the” stay distinct.
function readExperiment(hash, count) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  function single(key) {
    const values = params.getAll(key);
    return values.length === 1 ? values[0] : '';
  }
  const position = single('q');
  const raw = single('t');
  const t = Number(raw);
  return {
    selected: /^[1-9]\d*$/.test(position) && Number(position) <= count ? Number(position) - 1 : 2,
    causal: single('mask') !== '0',
    temperature: /^\d(?:\.\d{1,2})?$/.test(raw) && t >= 0.25 && t <= 3 && Number.isInteger(t * 20) ? t : 1,
    trace: single('trace') === '1',
  };
}

function experimentLink({ selected, causal, temperature, trace }) {
  // Always start from the published page, even when running from a local file.
  const link = new URL('https://aminreza3303.github.io/attention-by-hand/');
  if (selected !== 2 || !causal || temperature !== 1 || trace) {
    link.hash = new URLSearchParams({
      q: selected + 1, mask: Number(causal), t: temperature, trace: Number(trace),
    }).toString();
  }
  return link.href;
}

if (typeof module !== 'undefined') module.exports = { readExperiment, experimentLink };
