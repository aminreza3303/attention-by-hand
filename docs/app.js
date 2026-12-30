const el = id => document.getElementById(id);
const { tokens, q, k, v } = window.EXAMPLE;
const grid = el('grid');
const vector = (xs, digits = 0) => '[' + xs.map(x => x.toFixed(digits)).join(', ') + ']';
const percent = x => x > 0 && x < 0.0005 ? '<0.1%' : (100 * x).toFixed(1) + '%';
let selected;

function add(parent, tag, text, cls = '') {
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  parent.append(node);
  return node;
}

add(grid, 'span', 'Q ↓  K →', 'axis');
tokens.forEach(token => add(grid, 'span', token, 'key'));
const rows = tokens.map((token, i) => {
  const button = add(grid, 'button', token);
  button.onclick = () => { selected = i; render(); };
  const cells = tokens.map(() => add(grid, 'span', ''));
  const line = add(el('bars'), 'div', '', 'bar');
  add(line, 'span', token);
  const fill = add(add(line, 'div', ''), 'i', '');
  const amount = add(line, 'span', '');
  return { button, cells, fill, amount };
});

const prefixButtons = tokens.map((token, i) => {
  const button = add(el('prefix'), 'button', token);
  button.setAttribute('aria-label', 'Through token ' + (i + 1) + ', ' + token);
  const state = add(button, 'span', '');
  button.onclick = () => { selected = i; render(); };
  return { button, state };
});

function renderCache(temp, causal, output) {
  const step = decodeSteps(window.EXAMPLE, temp)[selected];
  prefixButtons.forEach(({button, state}, j) => {
    button.setAttribute('aria-pressed', j === selected);
    button.className = j < selected ? 'stored' : '';
    state.textContent = j < selected ? 'reuse' : j === selected ? 'add' : 'later';
  });
  el('restart').disabled = selected === 0;
  el('append').disabled = selected === tokens.length - 1;
  el('full').textContent = step.fullDots;
  el('kv').textContent = step.cachedDots;
  el('kv-bar').style.width = 100 * step.cachedDots / step.fullDots + '%';
  const saved = step.fullDots - step.cachedDots;
  el('savings').textContent = saved === 0 ? 'The first token has nothing to reuse.'
    : saved + (saved === 1 ? ' pair skipped' : ' pairs skipped') + ' across ' + step.size + ' steps.';
  el('kv-storage').textContent = step.cacheScalars + ' numbers × 2 bytes = ' + (step.cacheScalars * 2) + ' bytes';
  el('cached-query').textContent = 'Current token · ' + tokens[selected];
  el('cached-vector').textContent = vector(step.output, 4);
  const gap = Math.max(...output.map((x, i) => Math.abs(x - step.output[i])));
  el('match').textContent = causal
    ? gap < 1e-12 ? 'Matches the full causal row above.' : 'The causal outputs disagree.'
    : selected === tokens.length - 1 ? 'All tokens are present. The last row matches in both modes.'
    : 'The unmasked row can see later words. Largest output difference is ' + gap.toPrecision(3) + '.';
}

el('restart').onclick = () => { selected = 0; render(); };
el('append').onclick = () => { selected = Math.min(selected + 1, tokens.length - 1); render(); };

function render() {
  clearFeedback();
  const causal = el('mask').checked;
  const temp = Number(el('temp').value);
  el('degrees').textContent = temp.toFixed(2);
  const matrix = rows.map((row, i) => {
    const result = attentionRow(window.EXAMPLE, i, causal, temp);
    row.button.setAttribute('aria-pressed', i === selected);
    row.cells.forEach((cell, j) => {
      const blocked = causal && j > i;
      const weight = result.weights[j];
      cell.className = 'cell' + (blocked ? ' blocked' : '') + (i === selected ? ' active' : '');
      cell.style.setProperty('--weight', Math.sqrt(weight));
      cell.textContent = blocked ? '—' : weight.toFixed(2);
      cell.title = tokens[i] + ' → ' + tokens[j] + ' · ' + (blocked ? 'masked' : percent(weight));
    });
    return result;
  });
  const { dots, scores, weights, parts, output } = matrix[selected];
  el('heading').textContent = 'Query “' + tokens[selected] + '”';
  const future = weights.slice(selected + 1).reduce((a, b) => a + b, 0);
  el('lead').textContent = selected === tokens.length - 1
    ? 'Last word. No future keys to hide.'
    : percent(future) + ' of the weight goes to later words.';
  el('trace').replaceChildren();
  rows.forEach(({ fill, amount }, j) => {
    const blocked = causal && j > selected;
    fill.style.width = (weights[j] * 100) + '%';
    fill.className = j > selected ? 'future' : '';
    amount.textContent = blocked ? 'masked' : percent(weights[j]);
    const tr = add(el('trace'), 'tr', '');
    [tokens[j], vector(k[j]), dots[j], blocked ? '−∞' : scores[j].toFixed(3),
      weights[j].toFixed(4), vector(v[j]), vector(parts[j], 4)]
      .forEach(value => add(tr, 'td', value));
  });
  el('vector').textContent = vector(output, 4);
  renderCache(temp, causal, output);
  el('trace').closest('table').setAttribute('aria-label', 'Query ' + vector(q[selected]));
  document.querySelector('summary').textContent = 'Trace the arithmetic   ·   Q = ' + vector(q[selected]);
}

function applySettings(hash) {
  const settings = readExperiment(hash, tokens.length);
  selected = settings.selected;
  el('mask').checked = settings.causal;
  el('temp').value = settings.temperature;
  el('arithmetic').open = settings.trace;
  render();
}

function currentLink() {
  return experimentLink({
    selected,
    causal: el('mask').checked,
    temperature: Number(el('temp').value),
    trace: el('arithmetic').open,
  });
}

function clearFeedback() {
  el('copy-status').textContent = '';
  el('share-link').hidden = true;
}

el('copy').onclick = async () => {
  clearFeedback();
  const link = currentLink();
  try {
    await navigator.clipboard.writeText(link);
    if (link === currentLink()) el('copy-status').textContent = 'Experiment link copied.';
  } catch {
    if (link !== currentLink()) return;
    const field = el('share-link');
    field.value = link;
    field.hidden = false;
    field.focus();
    field.select();
    el('copy-status').textContent = 'Copy the selected link to share this experiment.';
  }
};

el('arithmetic').ontoggle = clearFeedback;
el('mask').onchange = el('temp').oninput = render;
el('reset').onclick = () => {
  applySettings('');
  if (window.location.hash) window.location.hash = '';
};
window.addEventListener('hashchange', () => applySettings(window.location.hash));
applySettings(window.location.hash);
