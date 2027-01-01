import {mountAnalysis} from './analysis.mjs?v=1';
import {readJobDocument} from './job-upload.mjs?v=docx-groq-2';
const el = id => document.getElementById(id);
document.querySelectorAll('.menu').forEach(menu => {
  const setMenu = open => menu.setAttribute('aria-expanded', String(open));
  menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      menu.focus();
    }
  });
});
const sampleSelect = el('sample'), job = el('job'), pdfInput = el('resume-file');
const extracted = el('extracted'), result = el('result'), announcement = el('announcement');
let samples = {}, skills = {}, mode = 'sample', generation = 0, loadingPDF = false, parsed = false;
let task = null;
let jobImport = null, jobRevision = 0, loadingJob = false, importedJob = false;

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
  const resumeReady = mode === 'sample' ? !!samples[sampleSelect.value] : !loadingPDF && !!extracted.value.trim();
  el('run').disabled = !resumeReady || loadingJob || !job.value.trim() || !Object.keys(skills).length;
  el('job-count').textContent = job.value.length.toLocaleString() + ' / 20,000';
}

function invalidate() {
  result.hidden = true;
  el('empty').hidden = false;
  announcement.textContent = '';
  clearCurrent();
  ready();
}

function loadSample() {
  resetJobFile();
  const item = samples[sampleSelect.value];
  if (item) {el('resume').textContent = item.resume; job.value = item.job; el('job-title').value = item.title;}
  invalidate();
}

let customJob = '';
function setMode(next) {
  if (next === mode) return;
  if (mode === 'pdf') customJob = job.value;
  resetJobFile();
  mode = next;
  const pdf = mode === 'pdf';
  el('sample-mode').setAttribute('aria-pressed', String(!pdf));
  el('pdf-mode').setAttribute('aria-pressed', String(pdf));
  el('sample-panel').hidden = pdf;
  el('pdf-panel').hidden = !pdf;
  if (pdf) { job.value = customJob; el('job-title').value = ''; el('company').value = ''; }
  else loadSample();
  invalidate();
}

el('sample-mode').addEventListener('click', () => setMode('sample'));
el('pdf-mode').addEventListener('click', () => setMode('pdf'));
sampleSelect.addEventListener('change', loadSample);
job.addEventListener('input', () => {
  if (loadingJob) resetJobFile();
  else if (importedJob) jobFileStatus('Imported text edited. Your changes will be analyzed.');
  invalidate();
});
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
  el('preview').hidden = false;
  el('preview').open = true;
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

// Job and resume imports have independent cancellation state.
const jobFile = el('job-file'), jobDrop = el('job-drop-zone');
function jobFileStatus(message, error = false) {
  el('job-file-status').classList.toggle('error', error);
  el('job-file-status').textContent = message;
}
function resetJobFile(preserveSelection = false) {
  ++jobRevision;
  if (jobImport) jobImport.abort();
  jobImport = null;
  loadingJob = importedJob = false;
  if (!preserveSelection) jobFile.value = '';
  el('clear-job-file').hidden = true;
  jobFileStatus('Processed on this device.');
}
async function importJob(file, preserveSelection = false) {
  if (!file) return;
  resetJobFile(preserveSelection);
  const id = jobRevision;
  const controller = new AbortController();
  jobImport = controller;
  loadingJob = true;
  el('clear-job-file').hidden = false;
  jobFileStatus('Reading job description on this device…');
  invalidate();
  try {
    const text = await readJobDocument(file, {signal:controller.signal});
    if (id !== jobRevision) return;
    job.value = text;
    importedJob = true;
    jobFileStatus(file.name + ' · Ready. Review or edit the text below.');
  } catch (error) {
    if (id !== jobRevision) return;
    // Keep any previous pasted text if the replacement fails.
    const known = /^(Choose|This |The document|No readable|Reading took)/.test(error.message ?? '');
    jobFileStatus(error.name === 'PasswordException' ? 'Password-protected PDFs are not supported.' :
      known ? error.message : 'Could not read the job description. Try another file or paste the text.', true);
    el('clear-job-file').hidden = true;
    jobFile.value = '';
  } finally {
    if (id === jobRevision) {
      jobImport = null;
      loadingJob = false;
      invalidate();
    }
  }
}
jobFile.addEventListener('change', () => void importJob(jobFile.files[0], true));
el('clear-job-file').addEventListener('click', () => {
  const hadImported = importedJob;
  resetJobFile();
  if (hadImported) job.value = '';
  invalidate();
});
jobDrop.addEventListener('dragover', event => {event.preventDefault(); jobDrop.classList.add('drag');});
jobDrop.addEventListener('dragleave', () => jobDrop.classList.remove('drag'));
jobDrop.addEventListener('drop', event => {
  event.preventDefault();
  jobDrop.classList.remove('drag');
  void importJob(event.dataTransfer.files[0]);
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
  if (el('run').disabled || loadingJob || (mode === 'pdf' && loadingPDF)) return;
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
  showAnalytics({hits, misses, requirements, mentions, pct, demo:mode === 'sample', title:mode === 'sample' ? samples[sampleSelect.value].title : (el('job-title').value.trim() || 'Resume analysis')});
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
  renderPreview();
}).catch(() => {
  el('resume').textContent = 'Couldn’t load the workspace configuration. Refresh to retry.';
  announcement.textContent = el('resume').textContent;
});

window.addEventListener('pagehide', () => {resetJobFile(); clearFile();});

/* Dashboard navigation and charts. The original signals() and PDF reader remain the engine. */
const pages = {overview:'Dashboard Overview',screen:'Resume Screening',gaps:'Skill Gap Analysis',insights:'Resume Insights',history:'Analysis History',reports:'Reports',help:'How It Works',settings:'Settings'};
let current = null;
const renderAnalysis = mountAnalysis(category);
let history = [];
let activePage = 'overview';
function navigate(page) {
  if (!Object.hasOwn(pages,page)) return;
  if (el('landing').hidden === false) window.scrollTo(0,0);
  el('landing').hidden = true;
  el('app').hidden = false;
  activePage = page;
  renderAnalysis(current, page);
  for (const key of Object.keys(pages)) el(key+'-page').hidden = key !== page;
  el('page-title').textContent = pages[page];
  for (const button of document.querySelectorAll('.sidebar [data-page]')) {
    const on = button.dataset.page === page;
    button.classList.toggle('active',on);
    if(on) button.setAttribute('aria-current','page'); else button.removeAttribute('aria-current');
  }
  window.scrollTo(0,0);
}
function goHome(event) {
  event.preventDefault();
  el('app').hidden = true;
  el('landing').hidden = false;
  window.scrollTo(0,0);
}
function startScreen() {
  setMode('pdf');
  el('preview').hidden = false;
  el('preview').open = true;
  navigate('screen');
}
document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>{
  if(b.dataset.page==='screen') startScreen(); else navigate(b.dataset.page);
}));
document.querySelectorAll('[data-home]').forEach(b=>b.addEventListener('click',goHome));
document.querySelectorAll('[data-demo]').forEach(b=>b.addEventListener('click',()=>{
  if(!Object.keys(samples).length){navigate('screen'); return;}
  setMode('sample');
  sampleSelect.value = Object.keys(samples)[0];
  loadSample();
  navigate('screen');
  el('workspace-form').requestSubmit();
}));
function toggleTheme(){
  const root=document.documentElement;
  root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';
  el('theme-toggle').textContent=root.dataset.theme==='dark'?'☀':'☾';
}
el('theme-toggle').addEventListener('click',toggleTheme);
el('settings-theme').addEventListener('click',toggleTheme);
const categoryGroups={
 'Programming':['Python','JavaScript','React','TypeScript','Java','FastAPI','REST APIs'],
 'Databases':['SQL','PostgreSQL','MySQL','SQL Server','BigQuery','Snowflake'],
 'Data engineering':['ETL','Spark','Airflow','Kafka','dbt','Databricks','Data Modeling','Data Warehousing','Data Validation'],
 'Analytics':['Excel','Pandas','NumPy','Statistics','Excel PivotTables'],
 'Visualization':['Power BI','Tableau','Power Query','DAX','Looker'],
 'Cloud & tools':['AWS','Azure','GCP','Docker','Kubernetes','Git'],
 'Machine learning':['Machine Learning']
};
function category(name){return Object.keys(categoryGroups).find(k=>categoryGroups[k].includes(name))||'Other';}
function node(tag,text,cls){
 const n=document.createElement(tag);
 if(text!==undefined)n.textContent=text;
 if(cls)n.className=cls;
 return n;
}
function bars(target,requirements,hits){
 const container=el(target);
 container.replaceChildren();
 const groups=new Map();
 requirements.forEach(name=>{
  const key=category(name);
  const pair=groups.get(key)||[0,0];
  pair[0]++;
  if(hits.includes(name))pair[1]++;
  groups.set(key,pair);
 });
 if(!groups.size){container.append(node('p','No supported requirements.'));return;}
 for(const [key,[total,matched]] of groups){
  const row=node('div',undefined,matched === total ? 'bar-row complete' : 'bar-row partial'), label=node('div',undefined,'bar-label');
  label.append(node('span',key),node('strong',matched+' / '+total));
  const progress=node('progress'); progress.max=total;progress.value=matched;
  progress.setAttribute('aria-label',key+' coverage: '+matched+' of '+total);
  row.append(label,progress);container.append(row);
 }
}
function renderPreview(){
 const s=Object.values(samples)[0];if(!s)return;
 const requirements=[...signals(s.job).keys()], mentions=signals(s.resume);
 const hits=requirements.filter(n=>mentions.has(n));
 const pct=requirements.length?Math.round(hits.length*100/requirements.length):null;
 el('preview-pct').textContent=pct===null?'N/A':pct+'%';
 document.querySelectorAll('.preview-ring').forEach(n=>n.style.setProperty('--coverage',(pct??0)+'%'));
 el('preview-summary').textContent=hits.length+' of '+requirements.length+' skills matched';
 bars('preview-bars',requirements,hits);
 el('preview-skills').replaceChildren(...requirements.map(name =>
   hits.includes(name) ? node('li','✓ ' + name) : node('li','Missing · ' + name,'missing')
 ));
}
function clearCurrent(){
 current=null;
 renderAnalysis(current, activePage);
 el('analysis-label').textContent='Run an analysis or explore a fictional demo.';
 el('csv').disabled=true;el('print').disabled=true;
}
function renderHistory(){
 const out=el('history-list');out.replaceChildren();
 if(!history.length){out.textContent='No analyses yet.';return;}
 for(const item of history){
  const row=node('div',undefined,'history-item');
  const info=node('div');
  info.append(node('strong',item.title),node('p',item.date+' · '+item.hits+' matched · '+item.misses+' not mentioned'));
  row.append(info,node('strong',item.pct===null?'N/A':item.pct+'%'));out.append(row);
 }
}
el('clear-history').addEventListener('click',()=>{history=[];renderHistory();});
function showAnalytics(data){
 current=data;
 renderAnalysis(current, activePage);
 el('analysis-label').textContent=(data.demo?'Fictional demo · ':'')+data.title;
 el('gauge-value').textContent=data.pct===null?'N/A':data.pct+'%';
 bars('category-bars',data.requirements,data.hits);
 history.unshift({title:data.demo?'Fictional demo':'Resume analysis',date:new Date().toLocaleString(),hits:data.hits.length,misses:data.misses.length,pct:data.pct});
 if(history.length>20)history.pop();
 renderHistory();
 el('csv').disabled=false;el('print').disabled=false;
 navigate('overview');
}
function csvCell(value){
 const text=String(value??'');
 const safe=/^[=+@\-\t\r]/.test(text)?"'"+text:text;
 return '"'+safe.replaceAll('"','""')+'"';
}
el('csv').addEventListener('click',()=>{
 if(!current)return;
 const rows=[['Skill','Category','Status','Evidence'],...current.requirements.map(name=>[name,category(name),current.hits.includes(name)?'Matched':'Not mentioned',current.mentions.get(name)||''])];
 const blob=new Blob([rows.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
 const url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download='resumelab-analysis.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
el('print').addEventListener('click',()=>{if(current){navigate('overview');window.print();}});

