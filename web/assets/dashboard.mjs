const el = id => document.getElementById(id);
const sampleSelect = el('sample'), job = el('job'), pdfInput = el('resume-file');
const extracted = el('extracted'), result = el('result'), announcement = el('announcement');
let samples = {}, skills = {}, mode = 'sample', generation = 0, loadingPDF = false, parsed = false;
let task = null;

function signals(text) {
  const result = new Map();
  const normalize = text.normalize('NFKC').replace(/\s+/gu, ' ');
  for (const [name, aliases] of Object.entries(skills)) {
    for (const alias of aliases) {
      const term = alias.replace(/[.*+?^$\{\}()|[\]\\]/g, '\\$&');
      const match = new RegExp('(?<![\\p{L}\\p{N}_])' + term + '(?![\\p{L}\\p{N}_])', 'iu').exec(normalize);
      if (match) {result.set(name, match[0]); break;}
    }
  }
  return result;
}

function ready() {
  const resumeReady = mode === 'sample' ? !!samples[sampleSelect.value] : parsed && !!extracted.value.trim();
  el('run').disabled = !resumeReady || !job.value.trim() || !Object.keys(skills).length;
  el('job-count').textContent = job.value.length.toLocaleString() + ' / 20,000';
}

function invalidate() {
  result.hidden = true;
  el('empty').hidden = false;
  announcement.textContent = '';
  ready();
}

function loadSample() {
  const item = samples[sampleSelect.value];
  if (item) {el('resume').textContent = item.resume; job.value = item.job;}
  invalidate();
}

let customJob = '';
function setMode(next) {
  if (next === mode) return;
  if (mode === 'pdf') customJob = job.value;
  mode = next;
  const pdf = mode === 'pdf';
  el('sample-mode').setAttribute('aria-pressed', String(!pdf));
  el('pdf-mode').setAttribute('aria-pressed', String(pdf));
  el('sample-panel').hidden = pdf;
  el('pdf-panel').hidden = !pdf;
  if (pdf) job.value = customJob;
  else loadSample();
  invalidate();
}

el('sample-mode').addEventListener('click', () => setMode('sample'));
el('pdf-mode').addEventListener('click', () => setMode('pdf'));
sampleSelect.addEventListener('change', loadSample);
job.addEventListener('input', invalidate);
extracted.addEventListener('input', invalidate);

function fileStatus(message, error = false) {
  el('file-status').classList.toggle('error', error);
  el('file-status').textContent = message;
}

function stopPDF() {
  if (task) {const old = task; task = null; void old.destroy().catch(() => {});}
}

function clearFile() {
  ++generation;
  stopPDF();
  pdfInput.value = '';
  extracted.value = '';
  parsed = loadingPDF = false;
  el('preview').hidden = true;
  el('preview').open = false;
  el('clear-file').hidden = true;
  fileStatus('Files stay on this device.');
  invalidate();
}

async function readPDF(file) {
  if (!file) return;
  clearFile();
  const id = generation;
  el('clear-file').hidden = false;
  if (!/\.pdf$/i.test(file.name)) {fileStatus('Choose a file ending in .pdf.', true); return;}
  if (file.size > 5 * 1024 * 1024 || !file.size) {fileStatus('Choose a non-empty PDF up to 5 MB.', true); return;}
  loadingPDF = true;
  fileStatus('Reading PDF on this device…');
  let timer;
  try {
    const pdfjs = await import('/pdfjs/pdf.min.mjs');
    const data = new Uint8Array(await file.arrayBuffer());
    if (id !== generation) return;
    const header = new TextDecoder().decode(data.subarray(0, 1024));
    if (!header.includes('%PDF-')) throw new Error('This file does not look like a valid PDF.');
    pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
    task = pdfjs.getDocument({data, isEvalSupported:false, useWasm:false, stopAtErrors:true, enableXfa:false});
    const current = task;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('This PDF took too long to read. Try exporting a simpler copy.')), 12000);
    });
    const read = async () => {
      const doc = await current.promise;
      if (doc.numPages > 10) throw new Error('Please choose a resume PDF with 10 pages or fewer.');
      const lines = [];
      let count = 0;
      for (let i = 1; i <= doc.numPages; ++i) {
        const page = await doc.getPage(i);
        const text = await page.getTextContent();
        const line = text.items.map(item => typeof item.str === 'string' ? item.str + (item.hasEOL ? '\n' : ' ') : '').join('');
        count += line.length;
        if (count > 60000) throw new Error('This PDF contains too much text for the demo.');
        lines.push(line);
        page.cleanup();
      }
      return lines.join('\n\n').trim();
    };
    const text = await Promise.race([read(), timeout]);
    if (id !== generation) return;
    if (!text) throw new Error('No selectable text found. Scanned PDFs are not supported. Export a text-based PDF and try again.');
    extracted.value = text;
    parsed = true;
    el('preview').hidden = false;
    fileStatus(file.name + ' · Ready');
  } catch (error) {
    if (id !== generation) return;
    const fallback = 'Could not read this PDF. Try a new export without password protection.';
    const known = /^(Please choose|This PDF|This file|No selectable text)/.test(error.message ?? '');
    fileStatus(error.name === 'PasswordException' ? 'Password-protected PDFs are not supported.' : (known ? error.message : fallback), true);
  } finally {
    clearTimeout(timer);
    if (id === generation) {stopPDF(); loadingPDF = false; invalidate();}
  }
}

pdfInput.addEventListener('change', () => void readPDF(pdfInput.files[0]));
el('clear-file').addEventListener('click', clearFile);
el('drop-zone').addEventListener('dragover', event => {event.preventDefault(); el('drop-zone').classList.add('drag');});
el('drop-zone').addEventListener('dragleave', () => el('drop-zone').classList.remove('drag'));
el('drop-zone').addEventListener('drop', event => {
  event.preventDefault();
  el('drop-zone').classList.remove('drag');
  void readPDF(event.dataTransfer.files[0]);
});

function list(id, entries, fallback) {
  el(id).replaceChildren(...(entries.length ? entries : [fallback]).map(value => {
    const li = document.createElement('li');
    if (!entries.length) li.className = 'plain';
    li.textContent = value;
    return li;
  }));
}

el('workspace-form').addEventListener('submit', event => {
  event.preventDefault();
  if (el('run').disabled || (mode === 'pdf' && loadingPDF)) return;
  const resume = mode === 'sample' ? samples[sampleSelect.value].resume : extracted.value;
  const mentions = signals(resume), requirements = [...signals(job.value).keys()];
  const hits = requirements.filter(name => mentions.has(name)), misses = requirements.filter(name => !mentions.has(name));
  const pct = requirements.length ? Math.round(hits.length * 100 / requirements.length) : null;
  el('ring').style.setProperty('--coverage', (pct ?? 0) + '%');
  el('coverage').textContent = pct === null ? 'N/A' : pct + '%';
  el('summary').textContent = pct === null ? 'No supported skills found in this job description.' :
    hits.length + ' of ' + requirements.length + ' supported job skills mentioned.';
  el('total').textContent = requirements.length;
  el('hits-count').textContent = hits.length;
  el('miss-count').textContent = misses.length;
  list('hits', hits, 'None found');
  list('misses', misses, requirements.length ? 'None' : 'No supported job skills');
  list('evidence', hits.map(name => name + ': “' + mentions.get(name) + '”'), 'No matching evidence.');
  el('empty').hidden = true;
  result.hidden = false;
  announcement.textContent = el('summary').textContent;
});

async function fetchJSON(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Request failed');
  return response.json();
}
Promise.all([fetchJSON('/api/samples'), fetchJSON('/api/skills')]).then(([examples, supported]) => {
  samples = examples; skills = supported;
  for (const [id, item] of Object.entries(samples)) sampleSelect.add(new Option(item.title, id));
  sampleSelect.disabled = false;
  if (mode === 'sample') loadSample();
  else ready();
}).catch(() => {
  el('resume').textContent = 'Couldn’t load the workspace configuration. Refresh to retry.';
  announcement.textContent = el('resume').textContent;
});

window.addEventListener('pagehide', clearFile);
