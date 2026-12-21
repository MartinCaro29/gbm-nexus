import { initViewer } from './viewer.js';
import { addSummary, explainTerms, initHelp } from './learning.js';
import { openBriefing } from './briefing.mjs';

const $ = selector => document.querySelector(selector);
const icons = {
  radar: 'M20 7a10 10 0 1 1-4-4 M16 9a5 5 0 1 1-4-2 M12 12l9-9 M12 12h.1',
  layers: 'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
  bookmark: 'M6 3h12v18l-6-4-6 4z',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
  refresh: 'M20 10a8 8 0 0 0-14-4L3 9m0-6v6h6 M4 14a8 8 0 0 0 14 4l3-3m0 6v-6h-6',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  external: 'M6 18 18 6M6 6h12v12',
  Paper: 'M5 2h9l5 5v15H5z M14 2v6h5 M9 12h6 M9 16h5',
  Trial: 'M9 3h6 M10 3v7L4 20q0 1 1 1h14q1 0 1-1l-6-10V3 M8 14h8'
};

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', icons[name]);
  svg.append(path);
  return svg;
}

document.querySelectorAll('[data-icon]').forEach(node => node.replaceWith(icon(node.dataset.icon)));
initViewer();
initHelp();

let saved = JSON.parse(localStorage.getItem('gbm.readingList') || '{}');
let examples = [];
let recent = null;
let page = 'radar';
let filter = 'All';
let message = '';

function recordCard(row) {
  const item = $('#record').content.firstElementChild.cloneNode(true);
  const type = item.querySelector('.type');
  type.classList.add(row.kind);
  type.append(icon(row.kind), row.kind === 'Trial' ? 'Clinical trial' : 'Research paper');
  const dateLabel = row.kind === 'Trial' ? 'Updated ' : 'Published ';
  item.querySelector('.date').textContent = row.date ? dateLabel + row.date : '';
  const link = item.querySelector('a');
  link.href = row.url;
  explainTerms(link, row.title);
  link.append(icon('external'));
  if (row.note) explainTerms(item.querySelector('p'), row.note);
  const identifier = row.kind === 'Trial' ? 'ClinicalTrials.gov · ' : 'Europe PMC · PMID ';
  const processed = row.processed ? ' · Processed ' + row.processed.slice(0, 10) : '';
  item.querySelector('.source').textContent = identifier + row.id + processed;
  const button = item.querySelector('.save');
  button.append(icon('bookmark'));
  button.setAttribute('aria-pressed', Boolean(saved[row.id]));
  button.title = (saved[row.id] ? 'Remove from saved' : 'Save') + ' · ' + row.title;
  button.onclick = () => {
    if (saved[row.id]) delete saved[row.id];
    else saved[row.id] = row;
    localStorage.setItem('gbm.readingList', JSON.stringify(saved));
    render();
  };
  addSummary(item, row);
  return item;
}

function render() {
  $('#count').textContent = Object.keys(saved).length;
  const reading = page === 'saved';
  const rows = reading ? Object.values(saved) : recent?.records ?? examples;
  const query = $('#query').value.trim().toLowerCase();
  const matches = rows.filter(row => {
    const text = [row.id, row.title, row.note, row.kind].join(' ').toLowerCase();
    return (filter === 'All' || row.kind + 's' === filter) && text.includes(query);
  });
  $('#examples').hidden = !recent || page !== 'radar';
  const noun = reading || recent ? 'record' : 'example';
  $('#total').textContent = matches.length + ' ' + noun + (matches.length === 1 ? '' : 's');
  const hasPair = rows.some(row => row.kind === 'Paper') && rows.some(row => row.kind === 'Trial');
  $('#export').hidden = !reading;
  $('#export').disabled = !hasPair;
  $('#status').textContent = message;
  if (reading) {
    $('#status').textContent = hasPair
      ? 'Choose one paper and one trial from all your bookmarks when you export.'
      : 'Save at least one paper and one trial to export a briefing.';
  }
  $('#records').replaceChildren(...matches.map(recordCard));
  if (!matches.length) {
    $('#records').textContent = reading && !rows.length
      ? 'Select a bookmark on Research radar to save a source here.'
      : 'No matching records. Try another keyword or filter.';
  }
}

function navigate() {
  page = location.hash.slice(1);
  if (!['imaging', 'saved'].includes(page)) page = 'radar';
  const lab = page === 'imaging';
  $('#workspace').classList.toggle('lab', lab);
  $('#feed').hidden = lab;
  $('#lesson').hidden = !lab;
  $('.lab-link').hidden = lab;
  $('.actions').hidden = page !== 'radar';
  $('#title').textContent = {radar: 'Research radar', saved: 'Saved sources', imaging: 'Imaging lab'}[page];
  $('#subtitle').textContent = {
    radar: 'Explore glioblastoma papers and clinical trial records.',
    saved: 'Your reading list on this device.',
    imaging: 'Compare MRI sequences and explore a 3D volume one slice at a time.'
  }[page];
  document.querySelectorAll('nav a').forEach(a => {
    if (a.hash === '#' + page) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  $('#query').value = '';
  $('#types button').click();
}

for (const button of document.querySelectorAll('#types button')) {
  button.onclick = () => {
    filter = button.textContent;
    for (const choice of button.parentElement.children) choice.setAttribute('aria-pressed', choice === button);
    render();
  };
}

$('#query').oninput = render;
$('#export').onclick = () => openBriefing(Object.values(saved), examples);
$('#examples').onclick = () => {
  recent = null;
  message = '';
  navigate();
};

$('#refresh').onclick = async () => {
  $('#refresh').disabled = true;
  message = 'Checking Europe PMC and ClinicalTrials.gov…';
  render();
  try {
    const response = await fetch('/refresh', {method: 'POST'});
    if (!response.ok) throw Error();
    const result = await response.json();
    if (result.failures.length === 2) throw Error();
    for (const row of result.records) {
      if (row.kind === 'Trial') row.processed = result.processed;
    }
    recent = result;
    message = 'Fetched ' + new Date(result.fetched).toLocaleString() + '. ';
    if (result.processed) message += 'ClinicalTrials.gov processed ' + result.processed.slice(0, 10) + '. ';
    message += 'Selected titles, IDs and dates only. Open the source to verify.';
    if (result.failures.length) message += ' Unavailable: ' + result.failures.join(', ') + '.';
    if (page === 'radar') navigate();
  } catch {
    message = 'Refresh failed. Keeping the current list. Check your connection and try again.';
  } finally {
    $('#refresh').disabled = false;
    render();
  }
};

window.addEventListener('hashchange', navigate);
navigate();
try {
  examples = await (await fetch('/examples')).json();
} catch {
  message = 'Could not load examples. Restart the local server and reload.';
}
render();
