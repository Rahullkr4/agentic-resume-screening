import {readDocx} from './docx.mjs?v=docx-groq-2';
/** Read job-description documents locally, using the existing bundled PDF.js and browser-native Word parsing. */
export const MAX_JOB_CHARS = 20000;
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_PAGES = 10;

function abortError() {
  const error = new Error('Job description import cancelled.');
  error.name = 'AbortError';
  return error;
}

export async function readJobDocument(file, {
  signal,
  loadPdf = () => import('/pdfjs/pdf.min.mjs'),
  timeoutMs = 12000
} = {}) {
  if (!file || !/\.(pdf|txt|docx)$/i.test(file.name))
    throw new Error('Choose a PDF, Word (.docx), or UTF-8 text (.txt) file.');
  if (!file.size || file.size > MAX_BYTES)
    throw new Error('Choose a non-empty document up to 5 MB.');
  let task = null, timer, closed = false, rejectInterrupt;
  const interrupt = new Promise((_, reject) => { rejectInterrupt = reject; });
  const onAbort = () => rejectInterrupt(abortError());
  const check = () => { if (closed || signal?.aborted) throw abortError(); };
  signal?.addEventListener('abort', onAbort, {once:true});
  timer = setTimeout(() => rejectInterrupt(new Error('Reading took too long. Try a simpler document or paste the text.')), timeoutMs);

  const read = async () => {
    check();
    const data = new Uint8Array(await file.arrayBuffer());
    check();
    let text;
    if (/\.txt$/i.test(file.name)) {
      try {
        text = new TextDecoder('utf-8', {fatal:true}).decode(data);
      } catch {
        throw new Error('This text file is not UTF-8. Save it as UTF-8 or paste the text.');
      }
      if (text.includes('\0')) throw new Error('This file is not plain text.');
    } else if (/\.docx$/i.test(file.name)) {
      text = await readDocx(data);
      check();
    } else {
      if (!new TextDecoder().decode(data.subarray(0, 1024)).includes('%PDF-'))
        throw new Error('This file does not look like a valid PDF.');
      const pdfjs = await loadPdf();
      check();
      pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
      task = pdfjs.getDocument({data, isEvalSupported:false, useWasm:false, stopAtErrors:true, enableXfa:false});
      const doc = await task.promise;
      check();
      if (doc.numPages > MAX_PAGES) throw new Error('Choose a PDF with 10 pages or fewer.');
      const lines = [];
      let count = 0;
      for (let i = 1; i <= doc.numPages; i++) {
        check();
        const page = await doc.getPage(i);
        const pageText = await page.getTextContent();
        check();
        const line = pageText.items.map(item => typeof item.str === 'string' ? item.str + (item.hasEOL ? '\n' : ' ') : '').join('');
        count += line.length;
        if (count > MAX_JOB_CHARS + 1024) throw new Error('The document exceeds the 20,000 character limit. Shorten it or paste the relevant requirements.');
        lines.push(line);
        page.cleanup();
      }
      text = lines.join('\n\n');
    }
    text = text.trim();
    if (!text) throw new Error('No readable text found. Image-only scans are not supported; paste the job description instead.');
    if (text.length > MAX_JOB_CHARS) throw new Error('The document exceeds the 20,000 character limit. Shorten it or paste the relevant requirements.');
    return text;
  };

  try {
    return await Promise.race([read(), interrupt]);
  } finally {
    closed = true;
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
    if (task) void Promise.resolve(task.destroy()).catch(() => {});
  }
}
