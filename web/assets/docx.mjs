/** Small, bounded, in-browser reader for Word .docx document text. No network I/O. */
const MAX_XML_BYTES = 4 * 1024 * 1024;
const WORD_NAMESPACES = new Set([
  'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
  'http://purl.oclc.org/ooxml/wordprocessingml/main'
]);

function invalid() {return new Error('This Word document is not a valid, supported .docx file.');}

export async function extractDocumentXML(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = at => view.getUint16(at, true);
  const u32 = at => view.getUint32(at, true);
  const n = bytes.length;
  // ZIP end of central directory is within the last 65,557 bytes.
  let end = -1;
  for (let i = n - 22; i >= Math.max(0, n - 65557); i--) {
    if (u32(i) === 0x06054b50 && i + 22 + u16(i + 20) === n) { end = i; break; }
  }
  if (end < 0 || u16(end+4) || u16(end+6) || u16(end+8)!==u16(end+10)) throw invalid();
  const entries = u16(end+10), centralSize = u32(end+12), central = u32(end+16);
  if (!entries || entries > 4096 || central + centralSize > end) throw invalid();
  const decoder = new TextDecoder('utf-8', {fatal:true});
  let offset = central, found = null;
  for (let i = 0; i < entries; i++) {
    if (offset+46 > central+centralSize || u32(offset) !== 0x02014b50) throw invalid();
    const flags = u16(offset+8), method = u16(offset+10), compressed = u32(offset+20), expanded = u32(offset+24);
    const nameLen = u16(offset+28), extraLen = u16(offset+30), commentLen = u16(offset+32);
    const local = u32(offset+42), next = offset+46+nameLen+extraLen+commentLen;
    if (next > central+centralSize) throw invalid();
    const name = decoder.decode(bytes.subarray(offset+46, offset+46+nameLen));
    if (name === 'word/document.xml') {
      if (found) throw invalid();
      found = {flags,method,compressed,expanded,local};
    }
    offset = next;
  }
  if (!found) throw invalid();
  const {flags,method,compressed,expanded,local} = found;
  if ((flags & 0x41) || ![0,8].includes(method) || expanded > MAX_XML_BYTES || !expanded ||
      local+30 > central || u32(local) !== 0x04034b50) throw invalid();
  const start = local+30+u16(local+26)+u16(local+28);
  if (start+compressed > central || start > central) throw invalid();
  const packed = bytes.subarray(start,start+compressed);
  let xml;
  if (method === 0) {
    if (compressed !== expanded) throw invalid();
    xml = packed;
  } else {
    // Don't allocate the ZIP's claimed uncompressed size or inflate other archive files.
    const reader = new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    let total=0; const parts=[];
    try {
      while(true){
        const {done,value}=await reader.read(); if(done)break;
        total+=value.byteLength;
        if(total > MAX_XML_BYTES || total > expanded) throw invalid();
        parts.push(value);
      }
    } finally {void reader.cancel().catch(()=>{});reader.releaseLock();}
    if(total!==expanded)throw invalid();
    xml=new Uint8Array(total);let pos=0;
    for(const part of parts){xml.set(part,pos);pos+=part.byteLength;}
  }
  return decoder.decode(xml);
}

export function wordText(xml) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw invalid();
  const doc = new DOMParser().parseFromString(xml,'application/xml');
  if(doc.getElementsByTagName('parsererror').length ||
      doc.documentElement.localName !== 'document' ||
      !WORD_NAMESPACES.has(doc.documentElement.namespaceURI)) throw invalid();
  const paras = [...doc.getElementsByTagNameNS('*','p')].filter(p=>WORD_NAMESPACES.has(p.namespaceURI));
  const lines=[];
  for(const p of paras) {
    const fragments=[];
    for(const item of p.getElementsByTagNameNS('*','*')) {
      if(!WORD_NAMESPACES.has(item.namespaceURI))continue;
      // Avoid duplicate text in nested paragraphs and only include visible text runs.
      let parent=item.parentElement;
      while(parent && parent!==p && parent.localName!=='p')parent=parent.parentElement;
      if(parent!==p)continue;
      if(item.localName==='t')fragments.push(item.textContent);
      else if(['tab','br','cr'].includes(item.localName))fragments.push(' ');
    }
    lines.push(fragments.join(''));
  }
  return lines.join('\n');
}

export async function readDocx(bytes) {
  try {return wordText(await extractDocumentXML(bytes));}
  catch(error) {if(error.message?.startsWith('This Word'))throw error; throw invalid();}
}
