const tips = {
  '.brand': 'GBM stands for glioblastoma, a type of brain cancer. This workspace is for learning and research.',
  'nav a[href="#radar"]': 'Compare research reports and trial plans. The starting list has five teaching examples.',
  'nav a[href="#imaging"], .lab-link': 'Explore a scan in three directions and compare it with its published regions.',
  'nav a[href="#saved"]': 'Bookmarks live in this browser. Open the original sources to check for changes.',
  '#refresh': 'Get up to 12 papers and 12 trial records. The two sources use different dates.',
  '#examples': 'Return to five selected records with plain-language reading notes.',
  '#query': 'Search the loaded cards by words or ID. Try CheckMate to see a study plan alongside the paper.',
  '#total': 'The count changes with your search and filters. These cards are a sample of available research.',
  '#types button': 'Filter the current list. A paper describes research. A registry record describes a planned study and may link to results.',
  '.save': 'Click the bookmark to add or remove this item in Saved.',
  '.type.Paper': 'A paper reports research. It might describe a dataset, an experiment, a clinical trial or a review.',
  '.type.Trial': 'A clinical trial studies a question in people. Its registration describes the planned research.',
  '.date': 'Published is the paper date. Updated is the registry posting date. An update can be administrative.',
  'article h2 a': 'Open the original source to check who was studied, what was measured and what the authors concluded.',
  '.source': 'PMID identifies a paper in PubMed. NCT identifies a study in ClinicalTrials.gov. Use these IDs to find the same record again.',
  '.brief > summary': 'Expand to ask a free local model to pick sentences from the source. It may miss context. Close to hide the summary.',
  '.brief h3': 'Study design tells you what was tested. Findings are observations. A contribution may be useful even when a treatment did not improve outcomes.',
  '.evidence summary': 'Compare the teaching notes with the sentences the model picked from the original source.',
  '#scan': 'This is one flat cross section. The purple area shows marked pixels when the mask is on. A blank slice says nothing about other slices.',
  '#slice': 'Drag through neighboring slices or press the arrow keys. The number is a position in this volume.',
  '.toggle': 'A mask is a map of selected pixels. Switch it off to see the underlying image.',
  '#reset': 'Return to the initial viewing angle, sequence and slice and show the mask.',
  '#credits': 'The original data providers and reuse terms. Display intensity has been rescaled and the labeled regions combined.',
  '#observation': 'The count describes the area marked in this slice. It cannot count cancer cells.',
};

const terms = {
  'glioblastoma': 'A type of brain cancer, often shortened to GBM.',
  'recurrent': 'The disease came back after earlier treatment.',
  'randomized': 'Chance was used to assign participants to groups.',
  'overall survival': 'How long participants lived from a specified starting point, regardless of the cause of death.',
  'median': 'The middle value when measurements are placed in order.',
  'cohort': 'A group of people studied together.',
  'mri': 'Magnetic resonance imaging uses a magnetic field and radio waves to make pictures inside the body.',
  'progression-free survival': 'Time until a study records worsening disease or death, as defined in that study.',
  'immunotherapy': 'Treatment that uses the immune system to fight disease.',
  'neoadjuvant': 'Given before the main treatment, often before surgery.',
  'placebo': 'An inactive comparison given to some participants in a study.',
  'endpoint': 'An outcome researchers planned to measure.',
  'in vitro': 'Studied outside a living body, for example in a dish.',
  'segmentation': 'Marking the parts of an image that belong to a region of interest.',
  'abstract': 'A short account of the study written by its authors. The full paper provides more context.'
};

export function explainTerms(node, text) {
  const pattern = new RegExp('\\b(' + Object.keys(terms).join('|') + ')\\b', 'gi');
  for (const part of text.split(pattern)) {
    const meaning = terms[part.toLowerCase()];
    if (typeof meaning === 'string') {
      const term = document.createElement('span');
      term.className = 'term';
      term.dataset.help = meaning;
      if (node.tagName !== 'A') term.tabIndex = 0;
      term.textContent = part;
      node.append(term);
    } else node.append(part);
  }
}

export function initHelp() {
  const tip = document.querySelector('#tip');
  const toggle = document.querySelector('#info');
  let active;
  function hide() {
    active?.removeAttribute('aria-describedby');
    active = null;
    tip.hidden = true;
  }
  function enable(value) {
    hide();
    toggle.setAttribute('aria-pressed', value);
    document.body.classList.toggle('explain', value);
    localStorage.setItem('gbm.info', String(value));
  }
  enable(localStorage.getItem('gbm.info') !== 'false');
  toggle.onclick = () => enable(toggle.getAttribute('aria-pressed') !== 'true');
  function show(event) {
    if (!document.body.classList.contains('explain')) return;
    const node = event.target.closest('[data-help]');
    if (node === active) return;
    hide();
    if (!node || !node.dataset.help) return;
    active = node;
    tip.textContent = node.dataset.help;
    node.setAttribute('aria-describedby', 'tip');
    tip.hidden = false;
    const rect = node.getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.left, innerWidth - tip.offsetWidth - 12));
    const above = rect.top - tip.offsetHeight - 8;
    const top = rect.bottom + tip.offsetHeight + 12 < innerHeight ? rect.bottom + 8 : Math.max(8, above);
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
  }
  document.addEventListener('pointerover', show);
  document.addEventListener('focusin', show);
  document.addEventListener('focusout', hide);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') hide(); });
  window.addEventListener('scroll', hide);
  window.addEventListener('resize', hide);
  window.addEventListener('hashchange', hide);
  annotate(document);
}

function annotate(container) {
  for (const [selector, tip] of Object.entries(tips)) {
    container.querySelectorAll(selector).forEach(element => element.dataset.help = tip);
  }
}

function line(parent, tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.append(node);
  return node;
}

function displaySummary(panel, result, row) {
  panel.replaceChildren();
  const registry = row.kind === 'Trial';
  const origin = result.tutorial ? 'Plain-English notes with AI-selected evidence' : 'AI-selected source sentences';
  line(panel, 'small', result.kind + ' · ' + origin + ' · Qwen3 4B');
  const labels = {
    study: registry ? 'What the trial planned' : 'What the researchers did',
    findings: 'Key findings',
    advance: 'What this adds · Is it a breakthrough?'
  };
  for (const [key, label] of Object.entries(labels)) {
    line(panel, 'h3', label);
    const text = result.notes[key] || result.evidence[key] || 'No clear statement selected. Check the original source.';
    explainTerms(line(panel, 'p', ''), text);
  }
  if (!registry) line(panel, 'small', 'Breakthrough status requires independent review. Check the full paper for limitations.');
  if (result.tutorial) {
    const evidence = line(panel, 'details', '');
    evidence.className = 'evidence';
    line(evidence, 'summary', 'Check selected source sentences');
    for (const text of Object.values(result.evidence)) explainTerms(line(evidence, 'p', ''), text);
  }
  const link = line(panel, 'a', 'Read original · ' + row.id + ' ↗');
  link.href = row.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.dataset.help = 'Check the original record. The model can select incomplete or irrelevant evidence.';
  annotate(panel);
}

const pending = new Map();
export function addSummary(item, row) {
  const details = line(item, 'details', '');
  details.className = 'brief';
  line(details, 'summary', row.kind === 'Trial' ? 'Trial overview' : 'Paper summary');
  const panel = line(details, 'div', '');
  panel.setAttribute('aria-live', 'polite');
  annotate(item);
  let loaded = false;
  details.ontoggle = async () => {
    if (!details.open || loaded) return;
    loaded = true;
    panel.textContent = 'Checking the source and selecting key sentences locally…';
    try {
      if (!pending.has(row.id)) {
        const task = fetch('/summary/' + row.id, {method: 'POST'})
          .then(response => response.json()).finally(() => pending.delete(row.id));
        pending.set(row.id, task);
      }
      const result = await pending.get(row.id);
      if (result.error) throw Error(result.error);
      displaySummary(panel, result, row);
    } catch (error) {
      loaded = false;
      panel.textContent = error.message + ' Close and reopen to retry.';
    }
  };
}
