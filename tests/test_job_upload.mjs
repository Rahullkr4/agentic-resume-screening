import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readJobDocument, MAX_JOB_CHARS} from '../web/assets/job-upload.mjs';

const file = (text, name = 'job.txt') => new File([text], name);
const pdfFixture = file('%PDF-1.7\nmock', 'job.pdf');

test('reads and trims an actual UTF-8 text file', async () => {
  assert.equal(await readJobDocument(file('  SQL, Python and ETL\n ')), 'SQL, Python and ETL');
});

test('rejects unsupported, empty, oversized, binary, corrupt and overlong files', async () => {
  await assert.rejects(readJobDocument(file('abc', 'job.docx')), /PDF or UTF-8/);
  await assert.rejects(readJobDocument(file('')), /non-empty/);
  await assert.rejects(readJobDocument(file('x'.repeat(5 * 1024 * 1024 + 1))), /5 MB/);
  await assert.rejects(readJobDocument(file('binary\0file')), /not plain text/);
  await assert.rejects(readJobDocument(file('not a PDF', 'job.pdf')), /valid PDF/);
  await assert.rejects(readJobDocument(file('x'.repeat(MAX_JOB_CHARS + 1))), /20,000/);
});

function mockPdf(pages) {
  let destroyed = false;
  const pdfjs = {
    GlobalWorkerOptions: {},
    getDocument: () => ({
      promise: Promise.resolve({
        numPages: pages.length,
        getPage: async i => ({
          getTextContent: async () => ({items: [{str:pages[i - 1],hasEOL:true}]}),
          cleanup: () => {}
        }),
      }),
      destroy: async () => {destroyed = true;},
    })
  };
  return {loadPdf: async () => pdfjs, destroyed: () => destroyed};
}

test('extracts multiple PDF pages locally and destroys parser', async () => {
  const mock = mockPdf(['SQL and Python','Power BI']);
  const text = await readJobDocument(pdfFixture, mock);
  assert.match(text, /^SQL and Python\s+Power BI$/);
  assert.equal(mock.destroyed(), true);
});

test('rejects blank/scanned PDFs and excessive page count', async () => {
  await assert.rejects(readJobDocument(pdfFixture, mockPdf([''])), /No readable text/);
  await assert.rejects(readJobDocument(pdfFixture, mockPdf(Array(11).fill('SQL'))), /10 pages/);
});

test('cancels and times out without accepting stale file contents', async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(readJobDocument(file('SQL'), {signal:controller.signal}), {name:'AbortError'});
  const slow = {name:'job.txt',size:12,arrayBuffer:()=>new Promise(()=>{})};
  await assert.rejects(readJobDocument(slow, {timeoutMs:5}), /took too long/);
});
