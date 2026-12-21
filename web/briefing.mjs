// Titles and notes are plain text, even when they contain Markdown or HTML.
function plain(value) {
  return (value || '').replace(/\s+/g, ' ').trim().replace(/[\\*\x60_[\]<>~|]/g, '\\$&');
}

function sourceLink(row) {
  if (row.kind === 'Paper' && /^[1-9]\d{0,8}$/.test(row.id)) {
    return 'https://europepmc.org/article/MED/' + row.id;
  }
  if (row.kind === 'Trial' && /^NCT\d{8}$/.test(row.id)) {
    return 'https://clinicaltrials.gov/study/' + row.id;
  }
  throw new Error('Invalid source ID');
}

export function formatBriefing(paper, trial, notes, today) {
  const registry = sourceLink(trial);
  const lines = [
    '# GBM Nexus · Glioblastoma research briefing',
    '',
    'Prepared ' + today + ' · Research only · Draft for review',
    '',
    '## Paper · ' + plain(paper.title),
    '',
    '[Europe PMC · PMID ' + paper.id + '](' + sourceLink(paper) + ')' +
      (paper.date ? ' · Published ' + plain(paper.date) : ''),
    '',
    '**Key finding** — ' + (plain(notes.finding) || 'Review the paper for findings.'),
    '',
    '**Why it matters** — ' + (plain(notes.context) || 'Pending review.'),
    '',
    '## Trial · ' + plain(trial.title),
    '',
    '[ClinicalTrials.gov · ' + trial.id + '](' + registry + ') · [Record history](' + registry + '?tab=history)',
    '',
    '**First observed** — One saved version. ' +
      (trial.date ? 'Registry update posted ' + plain(trial.date) + '. ' : '') +
      (trial.processed ? 'Registry data processed ' + plain(trial.processed.slice(0, 10)) + '.' : ''),
    '',
    '**Registry note** — ' + (plain(notes.plan) || 'Review the registered study plan.'),
    '',
    '**Why it matters** — ' + (plain(notes.relevance) || 'Pending review.'),
    '',
    'Registry status alone cannot establish site availability or treatment benefit.',
    '',
    notes.verified ? 'Both sources checked by the author on ' + today + '.' : 'Source checks pending.',
    ''
  ];
  return lines.map(line => line.trimEnd()).join('\n');
}

function download(markdown, today) {
  const file = new Blob([markdown], {type: 'text/markdown;charset=utf-8'});
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = 'gbm-nexus-briefing-' + today + '.md';
  link.click();
  // Give the browser time to start the download before releasing the file.
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

export function openBriefing(rows, examples) {
  const dialog = document.querySelector('#briefing');
  const form = dialog.querySelector('form');
  const fields = form.elements;
  const error = dialog.querySelector('#export-error');
  const drafts = new Map();
  const selected = {};
  form.reset();
  error.textContent = '';

  function populate(kind, select, link, note, why) {
    const records = rows.filter(row => row.kind === kind);
    select.replaceChildren(...records.map(row => new Option(row.title, row.id)));
    select.onchange = () => {
      // Keep each edit with its source if the user switches between bookmarks.
      const previous = selected[kind];
      if (previous) drafts.set(previous.id, [note.value, why.value]);
      const row = records[select.selectedIndex];
      selected[kind] = row;
      fields.verified.checked = false;
      const tutorial = examples.find(example => example.id === row.id)?.tutorial;
      const defaults = kind === 'Paper'
        ? [tutorial?.findings || '', tutorial?.advance || '']
        : [tutorial?.study || '', ''];
      [note.value, why.value] = drafts.get(row.id) || defaults;
      link.href = sourceLink(row);
      link.textContent = kind === 'Paper' ? 'Europe PMC · PMID ' + row.id : 'ClinicalTrials.gov · ' + row.id;
      if (kind === 'Trial') dialog.querySelector('#history-link').href = link.href + '?tab=history';
    };
    select.onchange();
  }

  populate('Paper', fields.paper, dialog.querySelector('#paper-link'), fields.finding, fields.context);
  populate('Trial', fields.trial, dialog.querySelector('#trial-link'), fields.plan, fields.relevance);
  dialog.querySelector('#cancel-export').onclick = () => dialog.close();
  form.onsubmit = event => {
    event.preventDefault();
    const today = new Date().toLocaleDateString('sv-SE');
    const notes = Object.fromEntries(new FormData(form));
    try {
      download(formatBriefing(selected.Paper, selected.Trial, notes, today), today);
      dialog.close();
    } catch {
      error.textContent = 'Download failed. Check the selected sources and try again.';
    }
  };
  dialog.showModal();
  dialog.scrollTop = 0;
}
