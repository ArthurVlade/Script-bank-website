/**
 * 100% Client-Side Lossless OOXML (.docx) Parser, Multi-Script Detector,
 * Script Auditor, and Multi-Style Word (.docx) & Markdown Exporter.
 * Powered by fflate (zero-dependency ZIP engine) + native DOMParser.
 * Zero serverless upload size limits; preserves bold/italic/underline/color,
 * RTL Arabic, tables, hyperlinks, embedded images, REF bars & [B-ROLL] cues.
 */

import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]+/;
const SCRIPT_PREFIX_RE =
  /^(?:SCRIPT|CASE|EPISODE|CHAPTER|DOCUMENTARY|PART\s+0*1\s*[-—:]\s*SCRIPT)\s*#?\s*0*(\d{1,3})\s*[:\-—.]\s*(.+)$/i;
const MASTER_COVER_RE =
  /(?:MASTER\s+(?:DOCUMENTARY\s+)?SCRIPT\s+BANK|PRODUCTION\s+COMPENDIUM|COMPLETE\s+SCRIPT\s+INVENTORY)/i;
const APPENDIX_HEADING_RE =
  /^(?:REFERENCES|PRIMARY\s+SOURCES|FACT[\-\s]?CHECK|APPENDIX|SOURCES|METADATA|FORENSIC\s+MEDIA|VERIFIED\s+SOURCE|SEO\s*&\s*PACKAGING|VIDIQ|RESEARCH\s+DOSSIER|PRODUCTION\s+NOTES|BIBLIOGRAPHY|CASE\s+DOSSIER|B[\-\s]?ROLL\s*&\s*ARCHIVAL)/i;
const CUE_BRACKET_RE =
  /^\*?\[\s*(?:CLIP\s+REF|PAUSE|VO\s+DELIVERY|B[\-\s]?ROLL|SFX|MUSIC|ARCHIVAL|ARCHIVE|3D\s+MAP|ON[\-\s]?SCREEN|VISUAL|CAMERA|CUT\s+TO|TIMELINE|ANIMATION|LOWER\s+THIRD)[^\]]*\]\*?$/i;
const REF_BADGE_RE = /^(?:QUR['’]?AN\s+REF|HADITH\s+REF|SOURCE\s+REF|REF\s*:)/i;
const INLINE_CITATION_RE =
  /(\(\s*(?:Qur['’]?an\s*[-—:,]?\s*)?(?:Surah|Sura|Surat)\s+[A-Za-z'’\-]+(?:\s+[A-Za-z'’\-]+){0,3}[,\s]+\d{1,3}:\d{1,3}(?:[-–]\d{1,3})?\s*\)|(?:Surah|Sura|Surat)\s+[A-Za-z'’\-]+(?:\s+[A-Za-z'’\-]+){0,3}\s*(?:\(\s*\d{1,3}:\d{1,3}(?:[-–]\d{1,3})?\s*\)|,\s*\d{1,3}:\d{1,3}(?:[-–]\d{1,3})?)|\(\s*(?:Sahih\s+al-Bukhari|Sahih\s+Muslim|Sunan\s+Abi\s+Dawud|Jami['’]?\s+at-Tirmidhi|Sunan\s+an-Nasa['’]?i|Sunan\s+Ibn\s+Majah|Musnad\s+Ahmad|Muwatta\s+Malik)[^)\n]{1,55}\)|(?:Sahih\s+al-Bukhari|Sahih\s+Muslim|Sunan\s+Abi\s+Dawud|Jami['’]?\s+at-Tirmidhi|Sunan\s+an-Nasa['’]?i|Sunan\s+Ibn\s+Majah|Musnad\s+Ahmad)\s*(?:\(\s*(?:Hadith\s+)?\d{1,5}(?:[-–&,;\s]+\d{1,5})*\s*\)|,\s*(?:[Hh]adith\s+)?\d{1,5}(?:[-–&,;\s]+\d{1,5})*))/gi;

const BANNED_SLOP_PATTERNS = [
  [/\bdelve(?:s|d|ing)?\b/gi, 'delve'],
  [/\btapestry\b/gi, 'tapestry'],
  [/\bbeacon\b/gi, 'beacon'],
  [/\btestament\b/gi, 'testament'],
  [/\bcrucible\b/gi, 'crucible'],
  [/\bsymphony\b/gi, 'symphony'],
  [/\bplethora\b/gi, 'plethora'],
  [/\bmyriad\b/gi, 'myriad'],
  [/\bpivotal\b/gi, 'pivotal'],
  [/\bparamount\b/gi, 'paramount'],
  [/\binvaluable\b/gi, 'invaluable'],
  [/\bgroundbreaking\b/gi, 'groundbreaking'],
  [/\bunwavering\b/gi, 'unwavering'],
  [/\bresonate(?:s|d)?\b/gi, 'resonate'],
  [/\bintertwined\b/gi, 'intertwined'],
  [/\bit is worth noting\b/gi, 'it is worth noting'],
  [/\bfurthermore\b/gi, 'furthermore'],
  [/\bmoreover\b/gi, 'moreover'],
  [/\bin essence\b/gi, 'in essence'],
  [/\bat the end of the day\b/gi, 'at the end of the day'],
  [/\blet that sink in\b/gi, 'let that sink in'],
  [/\blittle did they know\b/gi, 'little did they know'],
  [/\bfast forward to\b/gi, 'fast forward to'],
  [/\bpicture this\b/gi, 'picture this'],
  [/\bthe stage was set\b/gi, 'the stage was set'],
  [/\ba race against time\b/gi, 'a race against time'],
];

const STYLE_PALETTES = {
  original_adnan: {
    primary: '0B5D3B',
    accent: 'A67C2E',
    tint: 'EDF6F1',
    quoteTint: 'F3F9F6',
    text: '1A2026',
    muted: '4A5568',
    bodyFont: 'Georgia',
    headingFont: 'Calibri',
    bodyPt: 12,
    lineTwips: 324,
  },
  original_history: {
    primary: '14284B',
    accent: '14284B',
    tint: 'F0F4F8',
    quoteTint: 'F0F4F8',
    text: '1E242B',
    muted: '4A5568',
    bodyFont: 'Georgia',
    headingFont: 'Calibri',
    bodyPt: 11.5,
    lineTwips: 306,
  },
  original_crime: {
    primary: '8B1E1E',
    accent: '8B1E1E',
    tint: 'FDF2F2',
    quoteTint: 'FDF2F2',
    text: '1E242B',
    muted: '4A5568',
    bodyFont: 'Georgia',
    headingFont: 'Calibri',
    bodyPt: 11.5,
    lineTwips: 306,
  },
  original_medicine: {
    primary: '0C5A63',
    accent: '0C5A63',
    tint: 'EAF5F6',
    quoteTint: 'EAF5F6',
    text: '1A2026',
    muted: '4A5568',
    bodyFont: 'Georgia',
    headingFont: 'Calibri',
    bodyPt: 12,
    lineTwips: 336,
  },
  original_future: {
    primary: '432874',
    accent: 'A67C2E',
    tint: 'F2EEFA',
    quoteTint: 'F2EEFA',
    text: '1A2026',
    muted: '4A5568',
    bodyFont: 'Georgia',
    headingFont: 'Calibri',
    bodyPt: 12,
    lineTwips: 336,
  },
  editorial: {
    primary: '421D24',
    accent: '714CB6',
    tint: 'F2F0EB',
    quoteTint: 'F7F4FF',
    text: '292827',
    muted: '666666',
    bodyFont: 'Calibri',
    headingFont: 'Calibri',
    bodyPt: 11.5,
    lineTwips: 336,
  },
  teleprompter: {
    primary: '0B5D3B',
    accent: 'A67C2E',
    tint: 'EDF6F1',
    quoteTint: 'F3F9F6',
    text: '111315',
    muted: '525866',
    bodyFont: 'Calibri',
    headingFont: 'Calibri',
    bodyPt: 14,
    lineTwips: 372,
  },
  av_two_column: {
    primary: '14284B',
    accent: '714CB6',
    tint: 'F2F0EB',
    quoteTint: 'F7F4FF',
    text: '292827',
    muted: '525866',
    bodyFont: 'Calibri',
    headingFont: 'Calibri',
    bodyPt: 11,
    lineTwips: 312,
  },
  screenplay: {
    primary: '292827',
    accent: '421D24',
    tint: 'F2F0EB',
    quoteTint: 'F5F3EE',
    text: '1F1E1D',
    muted: '575553',
    bodyFont: 'Courier New',
    headingFont: 'Courier New',
    bodyPt: 12,
    lineTwips: 288,
  },
  dossier: {
    primary: '0C4243',
    accent: '421D24',
    tint: 'EBF3F3',
    quoteTint: 'F2F7F7',
    text: '1E242B',
    muted: '4A5568',
    bodyFont: 'Calibri',
    headingFont: 'Calibri',
    bodyPt: 10.5,
    lineTwips: 300,
  },
};

export function randomId(prefix = 'id') {
  const arr = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return `${prefix}_${Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

export function slugify(text, index = 1) {
  const clean = String(text || '').replace(/^(?:SCRIPT|CASE|EPISODE)\s*#?\s*\d+\s*[:\-—.]\s*/i, '');
  let s = clean.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  if (!s) s = `script_${String(index).padStart(2, '0')}`;
  return `${String(index).padStart(2, '0')}_${s.slice(0, 48).replace(/_+$/, '')}`;
}

// Fast, deterministic SHA-256 hex digest (16 chars) using native SubtleCrypto (or fallback FNV-1a)
export async function computeAstHash(blocks, metaRows) {
  const payload = JSON.stringify({ meta: metaRows || [], blocks: blocks || [] });
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 16);
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x01000193) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

function getWAttr(el, localName) {
  if (!el) return null;
  return el.getAttributeNS(W_NS, localName) ?? el.getAttribute(`w:${localName}`) ?? el.getAttribute(localName);
}

function getRAttr(el, localName) {
  if (!el) return null;
  return el.getAttributeNS(R_NS, localName) ?? el.getAttribute(`r:${localName}`) ?? el.getAttribute(localName);
}

function directChildrenByLocal(el, localName) {
  const out = [];
  if (!el) return out;
  for (let n = el.firstChild; n; n = n.nextSibling) {
    if (n.nodeType === 1 && n.localName === localName) out.push(n);
  }
  return out;
}

function firstDirectChild(el, localName) {
  if (!el) return null;
  for (let n = el.firstChild; n; n = n.nextSibling) {
    if (n.nodeType === 1 && n.localName === localName) return n;
  }
  return null;
}

function uint8ToBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function parseXml(xmlText, DOMParserImpl) {
  const Parser = DOMParserImpl || DOMParser;
  return new Parser().parseFromString(xmlText, 'application/xml');
}

function loadRelationshipsAndMedia(filesMap, DOMParserImpl) {
  const rels = {};
  const mediaDataUrls = {};
  const relsBytes = filesMap['word/_rels/document.xml.rels'];
  if (!relsBytes) return { rels, mediaDataUrls };

  const relDoc = parseXml(strFromU8(relsBytes), DOMParserImpl);
  const relNodes = relDoc.getElementsByTagName('Relationship');
  for (let i = 0; i < relNodes.length; i++) {
    const rel = relNodes[i];
    const rid = rel.getAttribute('Id') || '';
    const target = rel.getAttribute('Target') || '';
    const rtype = (rel.getAttribute('Type') || '').toLowerCase();
    if (!rid) continue;

    if (rtype.includes('hyperlink')) {
      rels[rid] = target;
    } else if (rtype.includes('image')) {
      let norm = target.replace(/^\/+/, '');
      if (!norm.startsWith('word/')) {
        norm = `word/${norm.replace(/^\.\//, '')}`;
      }
      const rawImg = filesMap[norm];
      if (rawImg) {
        const ext = (norm.split('.').pop() || 'png').toLowerCase();
        const mime =
          {
            png: 'image/png',
            jpg: 'image/jpeg',
            jpeg: 'image/jpeg',
            gif: 'image/gif',
            webp: 'image/webp',
            svg: 'image/svg+xml',
          }[ext] || 'image/png';
        mediaDataUrls[rid] = `data:${mime};base64,${uint8ToBase64(rawImg)}`;
      }
    }
  }
  return { rels, mediaDataUrls };
}

function loadStyleMap(filesMap, DOMParserImpl) {
  const styles = {};
  const styleBytes = filesMap['word/styles.xml'];
  if (!styleBytes) return styles;
  try {
    const doc = parseXml(strFromU8(styleBytes), DOMParserImpl);
    const list = doc.getElementsByTagNameNS(W_NS, 'style');
    for (let i = 0; i < list.length; i++) {
      const st = list[i];
      const sid = getWAttr(st, 'styleId');
      if (!sid) continue;
      const nameEl = firstDirectChild(st, 'name');
      const sname = (nameEl && getWAttr(nameEl, 'val')) || sid;
      const rPr = firstDirectChild(st, 'rPr');
      let sz = null;
      let bold = false;
      let color = null;
      if (rPr) {
        const szEl = firstDirectChild(rPr, 'sz');
        if (szEl && getWAttr(szEl, 'val')) {
          const parsedSz = parseFloat(getWAttr(szEl, 'val'));
          if (!Number.isNaN(parsedSz)) sz = parsedSz / 2;
        }
        bold = Boolean(firstDirectChild(rPr, 'b'));
        const colEl = firstDirectChild(rPr, 'color');
        if (colEl) color = getWAttr(colEl, 'val');
      }
      styles[sid] = { name: sname, sz, bold, color };
    }
  } catch {
    // ignore malformed styles.xml
  }
  return styles;
}

function extractRun(rEl, href = null) {
  let hasPb = false;
  const imgRids = [];

  const brs = rEl.getElementsByTagNameNS(W_NS, 'br');
  for (let i = 0; i < brs.length; i++) {
    if (getWAttr(brs[i], 'type') === 'page') hasPb = true;
  }

  const blips = rEl.getElementsByTagName('*');
  for (let i = 0; i < blips.length; i++) {
    if (blips[i].localName === 'blip') {
      const emb = getRAttr(blips[i], 'embed');
      if (emb) imgRids.push(emb);
    }
  }

  const texts = [];
  for (let ch = rEl.firstChild; ch; ch = ch.nextSibling) {
    if (ch.nodeType !== 1) continue;
    if (ch.localName === 't') texts.push(ch.textContent || '');
    else if (ch.localName === 'tab') texts.push('\t');
    else if (ch.localName === 'br' && getWAttr(ch, 'type') !== 'page') texts.push('\n');
  }

  const txt = texts.join('');
  if (!txt) return { run: null, hasPb, imgRids };

  const rPr = firstDirectChild(rEl, 'rPr');
  let bold = false;
  let italic = false;
  let underline = false;
  let strike = false;
  let rtl = ARABIC_RE.test(txt);
  let color = null;
  let highlight = null;
  let sizePt = null;

  if (rPr) {
    const bEl = firstDirectChild(rPr, 'b');
    if (bEl && !['0', 'false'].includes(getWAttr(bEl, 'val') || 'true')) bold = true;
    const iEl = firstDirectChild(rPr, 'i');
    if (iEl && !['0', 'false'].includes(getWAttr(iEl, 'val') || 'true')) italic = true;
    const uEl = firstDirectChild(rPr, 'u');
    if (uEl && (getWAttr(uEl, 'val') || 'single') !== 'none') underline = true;
    const sEl = firstDirectChild(rPr, 'strike');
    if (sEl && !['0', 'false'].includes(getWAttr(sEl, 'val') || 'true')) strike = true;
    if (firstDirectChild(rPr, 'rtl')) rtl = true;

    const cEl = firstDirectChild(rPr, 'color');
    if (cEl) {
      const cval = getWAttr(cEl, 'val');
      if (cval && cval.toLowerCase() !== 'auto') color = cval.toUpperCase();
    }
    const hlEl = firstDirectChild(rPr, 'highlight');
    if (hlEl) highlight = getWAttr(hlEl, 'val');

    const szEl = firstDirectChild(rPr, 'sz');
    if (szEl && getWAttr(szEl, 'val')) {
      const parsed = parseFloat(getWAttr(szEl, 'val'));
      if (!Number.isNaN(parsed)) sizePt = Math.round((parsed / 2) * 10) / 10;
    }
  }

  const runObj = { text: txt };
  if (bold) runObj.bold = true;
  if (italic) runObj.italic = true;
  if (underline) runObj.underline = true;
  if (strike) runObj.strike = true;
  if (rtl) runObj.rtl = true;
  if (color && !['1A2026', '1E242B', '000000', '292827'].includes(color)) runObj.color = color;
  if (highlight) runObj.highlight = highlight;
  if (sizePt) runObj._sizePt = sizePt;
  if (color) runObj._rawColor = color;
  if (href) runObj.href = href;

  return { run: runObj, hasPb, imgRids };
}

function mergeAdjacentRuns(runs) {
  if (!runs.length) return [];
  const sig = ['bold', 'italic', 'underline', 'strike', 'rtl', 'color', 'highlight', 'href'];
  const merged = [{ ...runs[0] }];
  for (let i = 1; i < runs.length; i++) {
    const r = runs[i];
    const prev = merged[merged.length - 1];
    if (sig.every((k) => prev[k] === r[k])) {
      prev.text += r.text;
    } else {
      merged.push({ ...r });
    }
  }
  return merged;
}

function stripTempRunMeta(runs) {
  return runs.map((r) => {
    const clean = { text: r.text };
    for (const k of ['bold', 'italic', 'underline', 'strike', 'rtl', 'color', 'highlight', 'href']) {
      if (r[k]) clean[k] = r[k];
    }
    return clean;
  });
}

function parseParagraphElement(pEl, rels, mediaMap, styleMap) {
  const pPr = firstDirectChild(pEl, 'pPr');
  let pStyle = null;
  let shdFill = null;
  const borders = {};
  let bidi = false;
  let isList = false;
  let ilvl = 0;
  let leftIndentTwips = 0;
  let pageBreakBefore = false;

  if (pPr) {
    const psEl = firstDirectChild(pPr, 'pStyle');
    if (psEl) pStyle = getWAttr(psEl, 'val');
    const shdEl = firstDirectChild(pPr, 'shd');
    if (shdEl) {
      const fill = getWAttr(shdEl, 'fill');
      if (fill && fill.toLowerCase() !== 'auto') shdFill = fill.toUpperCase();
    }
    const pBdr = firstDirectChild(pPr, 'pBdr');
    if (pBdr) {
      for (let side = pBdr.firstChild; side; side = side.nextSibling) {
        if (side.nodeType !== 1) continue;
        const sval = getWAttr(side, 'val') || 'none';
        if (sval !== 'none') {
          borders[side.localName] = {
            val: sval,
            color: (getWAttr(side, 'color') || '').toUpperCase(),
          };
        }
      }
    }
    if (firstDirectChild(pPr, 'bidi')) bidi = true;
    if (firstDirectChild(pPr, 'pageBreakBefore')) pageBreakBefore = true;
    const numPr = firstDirectChild(pPr, 'numPr');
    if (numPr) {
      isList = true;
      const ilvlEl = firstDirectChild(numPr, 'ilvl');
      if (ilvlEl && getWAttr(ilvlEl, 'val')) {
        ilvl = parseInt(getWAttr(ilvlEl, 'val'), 10) || 0;
      }
    }
    const indEl = firstDirectChild(pPr, 'ind');
    if (indEl && getWAttr(indEl, 'left')) {
      leftIndentTwips = parseInt(getWAttr(indEl, 'left'), 10) || 0;
    }
    const sectPr = firstDirectChild(pPr, 'sectPr');
    if (sectPr) {
      const tp = firstDirectChild(sectPr, 'type');
      const v = tp ? getWAttr(tp, 'val') : 'nextPage';
      if (['nextPage', 'evenPage', 'oddPage'].includes(v || 'nextPage')) pageBreakBefore = true;
    }
  }

  if (pStyle && pStyle.toLowerCase().includes('list')) isList = true;

  const rawRuns = [];
  const imgRids = [];
  let hasInlinePb = false;

  for (let ch = pEl.firstChild; ch; ch = ch.nextSibling) {
    if (ch.nodeType !== 1) continue;
    if (ch.localName === 'r') {
      const res = extractRun(ch);
      if (res.hasPb) hasInlinePb = true;
      imgRids.push(...res.imgRids);
      if (res.run) rawRuns.push(res.run);
    } else if (ch.localName === 'hyperlink') {
      const rid = getRAttr(ch, 'id');
      const href = rid ? rels[rid] || '' : '';
      for (const subR of directChildrenByLocal(ch, 'r')) {
        const res = extractRun(subR, href || null);
        if (res.hasPb) hasInlinePb = true;
        imgRids.push(...res.imgRids);
        if (res.run) rawRuns.push(res.run);
      }
    }
  }

  const outNodes = [];
  for (const irid of imgRids) {
    if (mediaMap[irid]) {
      outNodes.push({
        id: randomId('blk'),
        type: 'image',
        src: mediaMap[irid],
        alt: 'Embedded document graphic',
      });
    }
  }

  const fullText = rawRuns.map((r) => r.text).join('').trim();
  const hasPb = pageBreakBefore || hasInlinePb;

  if (!fullText) {
    if (borders.bottom) {
      outNodes.push({ id: randomId('blk'), type: 'divider' });
    }
    return { nodes: outNodes, hasPb };
  }

  const styleInfo = styleMap[pStyle || ''] || {};
  const styleName = (styleInfo.name || pStyle || '').toLowerCase();

  const latinSizes = rawRuns.filter((r) => r._sizePt && !r.rtl).map((r) => r._sizePt);
  const allSizes = rawRuns.filter((r) => r._sizePt).map((r) => r._sizePt);
  const maxPt =
    latinSizes.length > 0
      ? Math.max(...latinSizes)
      : allSizes.length > 0
      ? Math.max(...allSizes)
      : styleInfo.sz || 11.5;

  const nonWsRuns = rawRuns.filter((r) => r.text.trim());
  let allBold = nonWsRuns.length > 0 && nonWsRuns.every((r) => r.bold);
  if (allSizes.length === 0 && styleInfo.bold) allBold = true;

  const primaryColor = (rawRuns.find((r) => r._rawColor)?._rawColor || styleInfo.color || '').toUpperCase();

  let nodeType = 'paragraph';
  const extra = {};

  if (REF_BADGE_RE.test(fullText)) {
    nodeType = 'ref_callout';
    const up = fullText.toUpperCase();
    extra.refKind = up.includes('QUR') ? 'quran' : up.includes('HADITH') ? 'hadith' : 'source';
  } else if (
    CUE_BRACKET_RE.test(fullText) ||
    (shdFill === 'F4F5F7' && borders.left && fullText.startsWith('['))
  ) {
    nodeType = 'production_cue';
    const m = fullText.match(/^\*?\[\s*([^:\]]+?)\s*:\s*([\s\S]+?)\s*\]\*?$/);
    if (m) {
      extra.cueLabel = m[1].trim().toUpperCase();
      extra.cueBody = m[2].trim();
    }
  } else if (
    (borders.left && leftIndentTwips >= 250) ||
    ['quote', 'intense quote', 'blockquote'].includes(styleName)
  ) {
    if (bidi || (ARABIC_RE.test(fullText) && !/[A-Za-z]{6,}/.test(fullText))) {
      nodeType = 'arabic_quote';
    } else {
      nodeType = 'blockquote';
    }
  } else if (bidi && ARABIC_RE.test(fullText) && !/[A-Za-z]{6,}/.test(fullText)) {
    nodeType = 'arabic_quote';
  } else if (
    (SCRIPT_PREFIX_RE.test(fullText) && maxPt >= 16) ||
    (allBold && maxPt >= 18.5 && fullText.length < 240 && !borders.left) ||
    (['title', 'heading 1'].includes(styleName) && maxPt >= 18 && fullText.length < 240)
  ) {
    nodeType = 'script_title';
  } else if (
    allBold &&
    maxPt <= 11.5 &&
    (fullText.toUpperCase().includes('DOCUMENTARY SCRIPT') ||
      fullText.toUpperCase().includes('MASTER SCRIPT BANK'))
  ) {
    nodeType = 'kicker';
  } else if (
    (borders.left && shdFill && allBold && maxPt >= 12.5) ||
    ['heading 1', 'heading 2'].includes(styleName) ||
    (allBold && maxPt >= 13 && maxPt < 18.5)
  ) {
    nodeType = 'section_heading';
    extra.cleanHeading = fullText.trim();
  } else if (
    styleName === 'heading 3' ||
    (allBold && maxPt >= 12 && maxPt < 13 && (borders.bottom || fullText.length < 110))
  ) {
    nodeType = 'sub_heading';
  } else if (isList || (/^(?:[-•]\s+|\d+\.\s+)/.test(fullText) && leftIndentTwips >= 180)) {
    nodeType = 'list_item';
    if (/^\d+\.\s+/.test(fullText) || (pStyle && pStyle.toLowerCase().includes('number'))) {
      extra.ordered = true;
    }
    if (ilvl > 0) extra.level = ilvl;
  }

  const cleanMerged = stripTempRunMeta(mergeAdjacentRuns(rawRuns));
  const node = {
    id: randomId('blk'),
    type: nodeType,
    text: fullText,
    ...extra,
  };
  if (cleanMerged.length > 1 || (cleanMerged.length === 1 && Object.keys(cleanMerged[0]).length > 1)) {
    node.runs = cleanMerged;
  }
  if (primaryColor || shdFill) {
    node._themeHint = { color: primaryColor, shading: shdFill };
  }

  outNodes.push(node);
  return { nodes: outNodes, hasPb };
}

function parseTableElement(tblEl, rels, mediaMap, styleMap) {
  const rowsData = [];
  for (const tr of directChildrenByLocal(tblEl, 'tr')) {
    const rowCells = [];
    for (const tc of directChildrenByLocal(tr, 'tc')) {
      const tcPr = firstDirectChild(tc, 'tcPr');
      let shdFill = null;
      if (tcPr) {
        const shdEl = firstDirectChild(tcPr, 'shd');
        const fv = shdEl && getWAttr(shdEl, 'fill');
        if (fv && fv.toLowerCase() !== 'auto') shdFill = fv.toUpperCase();
      }
      const cellRuns = [];
      const pList = directChildrenByLocal(tc, 'p');
      pList.forEach((pEl, pIdx) => {
        const { nodes } = parseParagraphElement(pEl, rels, mediaMap, styleMap);
        for (const pn of nodes) {
          const rList = pn.runs || (pn.text ? [{ text: pn.text }] : []);
          if (rList.length) {
            if (cellRuns.length && pIdx > 0) cellRuns.push({ text: '\n' });
            cellRuns.push(...rList);
          }
        }
      });
      const merged = mergeAdjacentRuns(cellRuns);
      const cellTxt = merged.map((r) => r.text).join('').trim();
      const cellObj = { text: cellTxt };
      if (merged.length > 1 || (merged.length === 1 && Object.keys(merged[0]).length > 1)) {
        cellObj.runs = merged;
      }
      if (shdFill) cellObj._shading = shdFill;
      rowCells.push(cellObj);
    }
    if (rowCells.length) rowsData.push(rowCells);
  }

  if (!rowsData.length) return null;

  const isTwoCol = rowsData.every((r) => r.length === 2) && rowsData.length >= 2 && rowsData.length <= 14;
  const firstShd = rowsData[0][0]?._shading || '';
  const headerSameDark =
    rowsData[0].length >= 2 && firstShd && firstShd === (rowsData[0][1]?._shading || '');
  const metaKeywords = [
    'channel',
    'script',
    'episode',
    'case',
    'vidiq',
    'word',
    'runtime',
    'citation',
    'teleprompter',
    'setting',
  ];
  const looksLikeMeta =
    isTwoCol &&
    !headerSameDark &&
    rowsData.slice(0, 4).some((r) => metaKeywords.some((kw) => r[0].text.toLowerCase().includes(kw)));

  // Clean internal _shading flags
  const cleanRows = rowsData.map((r) =>
    r.map(({ _shading, ...rest }) => rest)
  );

  if (looksLikeMeta) {
    return {
      id: randomId('blk'),
      type: 'meta_table',
      rows: cleanRows,
      _themeHint: { shading: firstShd },
    };
  }
  return {
    id: randomId('blk'),
    type: 'data_table',
    rows: cleanRows,
    hasHeader: Boolean(headerSameDark || cleanRows.length > 1),
    _themeHint: { shading: firstShd },
  };
}

function detectThemeFromNodes(nodes) {
  const votes = { adnan: 0, history: 0, crime: 0, medicine: 0, future: 0 };
  for (const n of nodes.slice(0, 40)) {
    const h = n._themeHint || {};
    const col = (h.color || '').toUpperCase();
    const shd = (h.shading || '').toUpperCase();
    if (col === '0B5D3B' || ['EDF6F1', 'F3F9F6', 'EAF3EE'].includes(shd)) votes.adnan += 2;
    else if (col === '0C5A63' || ['EAF5F6', 'F4FAFB'].includes(shd)) votes.medicine += 2;
    else if (col === '432874' || ['F2EEFA', 'F8F6FC'].includes(shd)) votes.future += 2;
    else if (col === '14284B' || shd === 'F0F4F8') votes.history += 2;
    else if (col === '8B1E1E' || shd === 'FDF2F2') votes.crime += 2;
  }
  const ranked = Object.entries(votes).sort((a, b) => b[1] - a[1]);
  return ranked[0][1] > 0 ? ranked[0][0] : 'history';
}

export function auditScriptAst(blocks = [], metaRows = []) {
  const spokenChunks = [];
  let inAppendix = false;
  const acts = [];
  let currentAct = {
    id: 'intro',
    title: 'Opening',
    words: 0,
    blockId: blocks[0]?.id || '',
  };

  let quranRefs = 0;
  let hadithRefs = 0;
  let refBars = 0;
  let cueCount = 0;
  const links = [];

  for (const blk of blocks) {
    const btype = blk.type;
    const txt = blk.text || '';

    for (const r of blk.runs || []) {
      if (r.href) links.push({ label: (r.text || r.href).slice(0, 80), url: r.href });
    }
    if (btype === 'data_table' || btype === 'meta_table') {
      for (const row of blk.rows || []) {
        for (const cell of row) {
          for (const r of cell.runs || []) {
            if (r.href) links.push({ label: (r.text || r.href).slice(0, 80), url: r.href });
          }
        }
      }
    }

    if (btype === 'section_heading') {
      const cleanH = (blk.cleanHeading || txt).trim();
      if (APPENDIX_HEADING_RE.test(cleanH)) {
        inAppendix = true;
      } else {
        if (currentAct.words > 0 || currentAct.title !== 'Opening') acts.push(currentAct);
        currentAct = {
          id: `act_${acts.length + 1}`,
          title: cleanH,
          words: 0,
          blockId: blk.id,
        };
      }
      continue;
    }

    if (btype === 'production_cue') {
      cueCount += 1;
      continue;
    }

    if (btype === 'ref_callout') {
      refBars += 1;
      if (blk.refKind === 'quran') quranRefs += 1;
      else if (blk.refKind === 'hadith') hadithRefs += 1;
      continue;
    }

    if (
      inAppendix ||
      ['meta_table', 'data_table', 'kicker', 'script_title', 'sub_heading', 'divider', 'image'].includes(btype)
    ) {
      continue;
    }

    const inlineMatches = txt.match(INLINE_CITATION_RE) || [];
    for (const im of inlineMatches) {
      if (/surah|sura|surat|qur/i.test(im)) quranRefs += 1;
      else hadithRefs += 1;
    }

    const cleaned = txt.replace(/\[[^\]]*\]/g, ' ');
    const words = cleaned.match(/[A-Za-z0-9'\u2019\-]+/g) || [];
    if (words.length > 0) {
      spokenChunks.push(cleaned);
      currentAct.words += words.length;
    }
  }

  if (currentAct.words > 0 || acts.length === 0) acts.push(currentAct);

  const totalSpokenWords = acts.reduce((acc, a) => acc + a.words, 0);
  const fullSpoken = spokenChunks.join(' ');
  const cleanedForSlop = fullSpoken.toLowerCase().replace(/\b(?:old|new)\s+testament\b/g, 'scripture');

  const slopHits = [];
  for (const [pat, label] of BANNED_SLOP_PATTERNS) {
    const m = cleanedForSlop.match(pat);
    if (m && m.length) slopHits.push({ term: label, count: m.length });
  }

  let vidiqScore = null;
  let category = '';
  for (const [k = '', v = ''] of metaRows || []) {
    const kl = String(k).toLowerCase();
    if (kl.includes('score') || kl.includes('vidiq')) {
      const m = String(v).match(/\b(\d{2,3})\b/);
      if (m) vidiqScore = parseInt(m[1], 10);
    } else if (kl.includes('series') || kl.includes('episode') || kl.includes('case #') || kl.includes('category')) {
      const parts = String(v).split(/\s*[—\-]\s*/);
      category = parts.length > 1 ? parts.slice(1).join(' - ').trim() : String(v).trim();
    }
  }

  const seenUrls = new Set();
  const uniqueLinks = [];
  let ytCount = 0;
  for (const lk of links) {
    if (!seenUrls.has(lk.url)) {
      seenUrls.add(lk.url);
      uniqueLinks.push(lk);
      if (lk.url.includes('youtube.com') || lk.url.includes('youtu.be')) ytCount += 1;
    }
  }

  let cumWords = 0;
  for (const a of acts) {
    const startSec = Math.round((cumWords / 175) * 60);
    a.startTimecode = `${String(Math.floor(startSec / 60)).padStart(2, '0')}:${String(startSec % 60).padStart(2, '0')}`;
    a.durationMin = Math.round((a.words / 175) * 10) / 10;
    a.sharePct = Math.round((a.words / Math.max(totalSpokenWords, 1)) * 1000) / 10;
    cumWords += a.words;
  }

  return {
    spokenWords: totalSpokenWords,
    runtime175Min: Math.round((totalSpokenWords / 175) * 10) / 10,
    runtime150Min: Math.round((totalSpokenWords / 150) * 10) / 10,
    vidiqScore,
    category,
    quranRefs,
    hadithRefs,
    refBars,
    cueCount,
    youtubeLinks: ytCount,
    totalLinks: uniqueLinks.length,
    links: uniqueLinks.slice(0, 60),
    slopHits,
    acts,
  };
}

async function finalizeScriptSegment(segNodes, index, fallbackTitle) {
  if (!segNodes.length) return null;

  let kicker = '';
  let title = '';
  let metaRows = [];
  const bodyBlocks = [];
  let foundTitle = false;
  let foundMeta = false;

  for (let i = 0; i < segNodes.length; i++) {
    const { _themeHint, ...node } = segNodes[i];
    const ntype = node.type;
    if (!foundTitle && i <= 3 && ntype === 'kicker') {
      kicker = node.text;
      continue;
    }
    if (!foundTitle && i <= 4 && ntype === 'script_title') {
      const rawT = (node.text || '').trim();
      const mPre = rawT.match(SCRIPT_PREFIX_RE);
      title = mPre ? mPre[2].trim() : rawT;
      foundTitle = true;
      continue;
    }
    if (foundTitle && !foundMeta && i <= 6 && ntype === 'meta_table') {
      metaRows = (node.rows || [])
        .filter((r) => r.length >= 2)
        .map((r) => [r[0].text, r[1].text]);
      foundMeta = true;
      continue;
    }
    if (
      foundTitle &&
      i <= 8 &&
      ['section_heading', 'script_title'].includes(ntype) &&
      (node.text || '').trim().toLowerCase() === title.toLowerCase()
    ) {
      continue;
    }
    bodyBlocks.push(node);
  }

  if (!title) {
    if (bodyBlocks.length && ['section_heading', 'sub_heading'].includes(bodyBlocks[0].type)) {
      title = (bodyBlocks[0].text || '').trim();
      bodyBlocks.shift();
    } else {
      title = fallbackTitle;
    }
  }

  if (!bodyBlocks.length && !metaRows.length) return null;

  const nativeTheme = detectThemeFromNodes(segNodes);
  const metrics = auditScriptAst(bodyBlocks, metaRows);
  const integrityHash = await computeAstHash(bodyBlocks, metaRows);

  return {
    id: randomId('scr'),
    num: index,
    slug: slugify(title, index),
    title,
    series: metrics.category || '',
    kicker,
    nativeTheme,
    activeStyle: 'original',
    metaRows,
    blocks: bodyBlocks,
    metrics,
    integrityHash,
  };
}

export async function parseDocxBytes(uint8Bytes, filename = 'uploaded.docx', DOMParserImpl = null) {
  const baseName = filename.replace(/\.docx$/i, '');
  const cleanFallback =
    baseName
      .replace(/^\d+[_\-\s]+/, '')
      .replace(/_/g, ' ')
      .trim()
      .replace(/\b\w/g, (c) => c.toUpperCase()) || 'Untitled Script';

  const filesMap = unzipSync(uint8Bytes);
  const docBytes = filesMap['word/document.xml'];
  if (!docBytes) {
    throw new Error(`'${filename}' does not appear to be a valid .docx archive (missing word/document.xml).`);
  }

  const { rels, mediaDataUrls } = loadRelationshipsAndMedia(filesMap, DOMParserImpl);
  const styleMap = loadStyleMap(filesMap, DOMParserImpl);
  const xmlDoc = parseXml(strFromU8(docBytes), DOMParserImpl);
  const body = xmlDoc.getElementsByTagNameNS(W_NS, 'body')[0];
  if (!body) {
    return { filename, isMultiScript: false, compendiumOverview: null, scripts: [] };
  }

  const stream = [];
  let pendingPb = false;

  for (let child = body.firstChild; child; child = child.nextSibling) {
    if (child.nodeType !== 1) continue;
    if (child.localName === 'p') {
      const { nodes, hasPb } = parseParagraphElement(child, rels, mediaDataUrls, styleMap);
      if (hasPb && !nodes.length) {
        pendingPb = true;
      }
      nodes.forEach((pn, iN) => {
        stream.push({ node: pn, pbBefore: pendingPb || (hasPb && iN === 0) });
        pendingPb = false;
      });
    } else if (child.localName === 'tbl') {
      const tblNode = parseTableElement(child, rels, mediaDataUrls, styleMap);
      if (tblNode) {
        stream.push({ node: tblNode, pbBefore: pendingPb });
        pendingPb = false;
      }
    }
  }

  if (!stream.length) {
    return { filename, isMultiScript: false, compendiumOverview: null, scripts: [] };
  }

  // Multi-script boundary detection
  const splitStarts = [];
  for (let idx = 0; idx < stream.length; idx++) {
    const { node, pbBefore } = stream[idx];
    if (node.type !== 'script_title') continue;

    const txt = (node.text || '').trim();
    const isNumbered = SCRIPT_PREFIX_RE.test(txt);
    const prevIsKicker = idx > 0 && stream[idx - 1].node.type === 'kicker';
    const pbOnKicker = prevIsKicker && stream[idx - 1].pbBefore;
    const hasPbTrigger = pbBefore || pbOnKicker;
    const startPos = prevIsKicker ? idx - 1 : idx;

    if (idx <= 3 && splitStarts.length === 0) {
      splitStarts.push(0);
    } else if (isNumbered || hasPbTrigger) {
      if (!splitStarts.length || startPos > splitStarts[splitStarts.length - 1] + 2) {
        splitStarts.push(startPos);
      }
    } else {
      const prevStart = splitStarts.length ? splitStarts[splitStarts.length - 1] : 0;
      let prevWords = 0;
      for (let j = prevStart; j < startPos; j++) {
        if (stream[j].node.type === 'paragraph') {
          prevWords += (stream[j].node.text || '').split(/\s+/).length;
        }
      }
      if (prevWords >= 120) splitStarts.push(startPos);
    }
  }

  if (!splitStarts.length) splitStarts.push(0);

  let rawSegments = [];
  for (let s = 0; s < splitStarts.length; s++) {
    const start = splitStarts[s];
    const end = s + 1 < splitStarts.length ? splitStarts[s + 1] : stream.length;
    const seg = stream.slice(start, end).map((x) => x.node);
    if (seg.length) rawSegments.push(seg);
  }

  let compendiumOverview = null;
  if (rawSegments.length >= 2) {
    const seg0Text = rawSegments[0]
      .slice(0, 6)
      .map((n) => n.text || '')
      .join(' ');
    const hasScriptPrefixInSeg1 = rawSegments[1]
      .slice(0, 3)
      .some((n) => n.type === 'script_title' && SCRIPT_PREFIX_RE.test(n.text || ''));
    if (MASTER_COVER_RE.test(seg0Text) || hasScriptPrefixInSeg1) {
      const coverTitle = rawSegments[0].find((n) => n.type === 'script_title')?.text || baseName;
      const coverNotes = rawSegments[0]
        .filter((n) => n.type === 'paragraph' && (n.text || '').length > 20)
        .map((n) => n.text);
      const tocTable = rawSegments[0].find((n) => n.type === 'data_table');
      compendiumOverview = {
        title: coverTitle,
        notes: coverNotes,
        inventoryRows: tocTable ? tocTable.rows.map((r) => r.map((c) => c.text)) : [],
      };
      rawSegments = rawSegments.slice(1);
    }
  }

  const scripts = [];
  for (let i = 0; i < rawSegments.length; i++) {
    const fb = rawSegments.length === 1 ? cleanFallback : `${cleanFallback} — Script ${String(i + 1).padStart(2, '0')}`;
    const parsed = await finalizeScriptSegment(rawSegments[i], i + 1, fb);
    if (parsed) scripts.push(parsed);
  }

  return {
    filename,
    isMultiScript: scripts.length > 1,
    compendiumOverview,
    scripts,
  };
}

// ==============================================================================
// LOSSLESS MULTI-STYLE OOXML .DOCX GENERATOR (Pure Browser via fflate)
// ==============================================================================

function escXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function resolvePalette(scriptObj, styleOverride = null) {
  const styleKey = styleOverride || scriptObj?.activeStyle || 'original';
  if (styleKey === 'original') {
    const nt = scriptObj?.nativeTheme || 'history';
    return {
      styleKey: 'original',
      pal: STYLE_PALETTES[`original_${nt}`] || STYLE_PALETTES.original_history,
    };
  }
  return {
    styleKey,
    pal: STYLE_PALETTES[styleKey] || STYLE_PALETTES.editorial,
  };
}

function makeRunXml(text, opts = {}) {
  const {
    font = 'Calibri',
    sizePt = 11.5,
    bold = false,
    italic = false,
    underline = false,
    color = '1A2026',
    rtl = false,
  } = opts;
  const szHalf = Math.round(sizePt * 2);
  const rPr = [
    `<w:rFonts w:ascii="${escXml(font)}" w:hAnsi="${escXml(font)}" w:cs="${escXml(font)}"/>`,
    bold ? '<w:b/>' : '',
    italic ? '<w:i/>' : '',
    underline ? '<w:u w:val="single"/>' : '',
    `<w:color w:val="${escXml(color.replace(/^#/, ''))}"/>`,
    `<w:sz w:val="${szHalf}"/><w:szCs w:val="${szHalf}"/>`,
    rtl ? '<w:rtl/>' : '',
  ]
    .filter(Boolean)
    .join('');

  // Preserve newlines inside a single run via <w:br/>
  const lines = String(text ?? '').split('\n');
  const inner = lines
    .map((ln, i) => `${i > 0 ? '<w:br/>' : ''}<w:t xml:space="preserve">${escXml(ln)}</w:t>`)
    .join('');
  return `<w:r><w:rPr>${rPr}</w:rPr>${inner}</w:r>`;
}

function makeRunsXml(runs, fallbackText, pal, ctx, opts = {}) {
  const { basePt = pal.bodyPt, forceItalic = false, preserveOrigColors = false } = opts;
  const effective = runs && runs.length ? runs : [{ text: fallbackText || '' }];
  return effective
    .map((r) => {
      const txt = r.text || '';
      if (!txt) return '';
      if (r.href) {
        const rId = ctx.registerHyperlink(r.href);
        const rXml = makeRunXml(txt, {
          font: pal.bodyFont,
          sizePt: basePt,
          underline: true,
          color: pal.accent,
        });
        return `<w:hyperlink r:id="${rId}">${rXml}</w:hyperlink>`;
      }
      const isRtl = Boolean(r.rtl) || ARABIC_RE.test(txt);
      if (isRtl) {
        return makeRunXml(txt, {
          font: 'Traditional Arabic',
          sizePt: basePt + 3.5,
          bold: true,
          color: pal.primary,
          rtl: true,
        });
      }
      const isCite = INLINE_CITATION_RE.test(txt.trim());
      INLINE_CITATION_RE.lastIndex = 0;
      const runColor =
        preserveOrigColors && r.color
          ? r.color
          : isCite
          ? pal.primary
          : pal.text;

      return makeRunXml(txt, {
        font: pal.bodyFont,
        sizePt: basePt,
        bold: Boolean(r.bold) || isCite,
        italic: Boolean(r.italic) || forceItalic,
        underline: Boolean(r.underline),
        color: runColor,
      });
    })
    .join('');
}

function makeParaXml(innerXml, opts = {}) {
  const {
    spaceBefore = 0,
    spaceAfter = 160,
    lineTwips = 310,
    leftIndent = 0,
    rightIndent = 0,
    shading = null,
    leftBorderColor = null,
    leftBorderSz = 18,
    bottomBorderColor = null,
    bottomBorderSz = 12,
    align = null,
    bidi = false,
    keepNext = false,
    pageBreakBefore = false,
  } = opts;

  const pBdrParts = [];
  if (leftBorderColor) {
    pBdrParts.push(`<w:left w:val="single" w:sz="${leftBorderSz}" w:space="10" w:color="${leftBorderColor}"/>`);
  }
  if (bottomBorderColor) {
    pBdrParts.push(`<w:bottom w:val="single" w:sz="${bottomBorderSz}" w:space="6" w:color="${bottomBorderColor}"/>`);
  }

  const pPr = [
    pageBreakBefore ? '<w:pageBreakBefore/>' : '',
    keepNext ? '<w:keepNext/>' : '',
    bidi ? '<w:bidi/>' : '',
    pBdrParts.length ? `<w:pBdr>${pBdrParts.join('')}</w:pBdr>` : '',
    shading ? `<w:shd w:val="clear" w:color="auto" w:fill="${shading}"/>` : '',
    `<w:spacing w:before="${spaceBefore}" w:after="${spaceAfter}" w:line="${lineTwips}" w:lineRule="auto"/>`,
    leftIndent || rightIndent ? `<w:ind w:left="${leftIndent}" w:right="${rightIndent}"/>` : '',
    align ? `<w:jc w:val="${align}"/>` : '',
  ]
    .filter(Boolean)
    .join('');

  return `<w:p><w:pPr>${pPr}</w:pPr>${innerXml}</w:p>`;
}

function makeTableXml(rowsXml, borderHex = 'D9D7D2') {
  return `<w:tbl><w:tblPr><w:tblW w:w="9360" w:type="dxa"/><w:tblBorders><w:top w:val="single" w:sz="6" w:space="0" w:color="${borderHex}"/><w:bottom w:val="single" w:sz="6" w:space="0" w:color="${borderHex}"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="${borderHex}"/><w:left w:val="none"/><w:right w:val="none"/><w:insideV w:val="none"/></w:tblBorders></w:tblPr>${rowsXml.join('')}</w:tbl>`;
}

function makeCellXml(innerParaXml, widthDxa, shading = 'FFFFFF') {
  return `<w:tc><w:tcPr><w:tcW w:w="${widthDxa}" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="${shading}"/><w:tcMar><w:top w:w="80" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/><w:left w:w="130" w:type="dxa"/><w:right w:w="130" w:type="dxa"/></w:tcMar></w:tcPr>${innerParaXml}</w:tc>`;
}

function renderScriptBodyXml(scriptObj, ctx, styleOverride = null, pageBreakBefore = false, titlePrefix = '') {
  const { styleKey, pal } = resolvePalette(scriptObj, styleOverride);
  const preserveOrig = styleKey === 'original';
  const out = [];

  const kicker = scriptObj.kicker || `SCRIPTHOUSE STUDIO   •   ${styleKey.toUpperCase().replace(/_/g, ' ')}`;
  out.push(
    makeParaXml(
      makeRunXml(kicker, { font: pal.headingFont, sizePt: 9, bold: true, color: pal.accent }),
      { spaceBefore: 40, spaceAfter: 40, lineTwips: 240, pageBreakBefore }
    )
  );

  out.push(
    makeParaXml(
      makeRunXml(`${titlePrefix}${scriptObj.title || 'Untitled Script'}`, {
        font: pal.headingFont,
        sizePt: styleKey === 'screenplay' ? 16 : 20,
        bold: true,
        color: pal.primary,
      }),
      { spaceAfter: 200, lineTwips: 260, bottomBorderColor: pal.accent, bottomBorderSz: 14 }
    )
  );

  const metaRows = scriptObj.metaRows || [];
  if (metaRows.length && styleKey !== 'teleprompter') {
    const tblRows = metaRows.map(([k, v], i) => {
      const c0 = makeCellXml(
        makeParaXml(makeRunXml(k, { font: pal.headingFont, sizePt: 9.5, bold: true, color: pal.primary }), {
          spaceAfter: 20,
          lineTwips: 240,
        }),
        3060,
        pal.tint
      );
      const c1 = makeCellXml(
        makeParaXml(makeRunXml(v, { font: pal.headingFont, sizePt: 9.5, color: pal.text }), {
          spaceAfter: 20,
          lineTwips: 240,
        }),
        6300,
        i % 2 === 0 ? 'FFFFFF' : 'FAFAFA'
      );
      return `<w:tr>${c0}${c1}</w:tr>`;
    });
    out.push(makeTableXml(tblRows));
    out.push(makeParaXml('', { spaceAfter: 120 }));
  }

  const blocks = scriptObj.blocks || [];

  const emitDataTable = (blk) => {
    const rows = blk.rows || [];
    if (!rows.length) return;
    const ncols = Math.max(...rows.map((r) => r.length), 1);
    const colW = Math.floor(9360 / ncols);
    const tblRows = rows.map((row, rIdx) => {
      const isHdr = rIdx === 0 && blk.hasHeader !== false && rows.length > 1;
      const cells = Array.from({ length: ncols }, (_, cIdx) => {
        const cell = row[cIdx] || { text: '' };
        if (isHdr) {
          return makeCellXml(
            makeParaXml(
              makeRunXml(cell.text || '', { font: pal.headingFont, sizePt: 9, bold: true, color: 'FFFFFF' }),
              { spaceAfter: 20, lineTwips: 240 }
            ),
            colW,
            pal.primary
          );
        }
        return makeCellXml(
          makeParaXml(
            makeRunsXml(cell.runs, cell.text, pal, ctx, { basePt: 9.5, preserveOrigColors: preserveOrig }),
            { spaceAfter: 20, lineTwips: 240 }
          ),
          colW,
          rIdx % 2 === 1 ? 'FFFFFF' : pal.tint
        );
      });
      return `<w:tr>${cells.join('')}</w:tr>`;
    });
    out.push(makeTableXml(tblRows));
    out.push(makeParaXml('', { spaceAfter: 100 }));
  };

  // Special Two-Column A/V Production Grid
  if (styleKey === 'av_two_column') {
    const avRows = [];
    let pendingCues = [];
    let cumWords = 0;

    for (const blk of blocks) {
      const bt = blk.type;
      const txt = blk.text || '';
      if (bt === 'production_cue' || bt === 'ref_callout') {
        pendingCues.push(txt);
      } else if (bt === 'section_heading') {
        avRows.push({ kind: 'section', blk, cues: [], wAt: cumWords });
        pendingCues = [];
      } else if (['paragraph', 'blockquote', 'arabic_quote', 'list_item'].includes(bt)) {
        avRows.push({ kind: 'pair', blk, cues: [...pendingCues], wAt: cumWords });
        pendingCues = [];
        cumWords += (txt.match(/[A-Za-z0-9'\u2019\-]+/g) || []).length;
      }
    }

    if (avRows.length) {
      const hdrRow = `<w:tr>${makeCellXml(
        makeParaXml(
          makeRunXml('TIMECODE / VISUAL & EDITOR CUES', {
            font: pal.headingFont,
            sizePt: 9,
            bold: true,
            color: 'FFFFFF',
          }),
          { spaceAfter: 20, lineTwips: 240 }
        ),
        3160,
        pal.primary
      )}${makeCellXml(
        makeParaXml(
          makeRunXml('AUDIO / SPOKEN NARRATION', {
            font: pal.headingFont,
            sizePt: 9,
            bold: true,
            color: 'FFFFFF',
          }),
          { spaceAfter: 20, lineTwips: 240 }
        ),
        6200,
        pal.primary
      )}</w:tr>`;

      const dataRows = avRows.map((row) => {
        if (row.kind === 'section') {
          return `<w:tr>${makeCellXml(
            makeParaXml(
              makeRunXml('ACT / SCENE', { font: pal.headingFont, sizePt: 9, bold: true, color: pal.accent }),
              { spaceAfter: 20, lineTwips: 240 }
            ),
            3160,
            pal.tint
          )}${makeCellXml(
            makeParaXml(
              makeRunXml((row.blk.cleanHeading || row.blk.text || '').trim(), {
                font: pal.headingFont,
                sizePt: 11.5,
                bold: true,
                color: pal.primary,
              }),
              { spaceAfter: 20, lineTwips: 240 }
            ),
            6200,
            pal.tint
          )}</w:tr>`;
        }

        const sec = Math.round((row.wAt / 175) * 60);
        const tc = `[${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}]`;
        const cueStr = row.cues.length ? row.cues.join('\n\n') : '—';
        const leftXml = makeParaXml(
          makeRunXml(`${tc}\n`, { font: 'Courier New', sizePt: 8.5, bold: true, color: pal.accent }) +
            makeRunXml(cueStr, { font: pal.headingFont, sizePt: 9, italic: true, color: pal.muted }),
          { spaceAfter: 40, lineTwips: 250 }
        );
        const rightXml = makeParaXml(
          makeRunsXml(row.blk.runs, row.blk.text, pal, ctx, { basePt: 11 }),
          { spaceAfter: 40, lineTwips: 280 }
        );
        return `<w:tr>${makeCellXml(leftXml, 3160, 'F8F7F4')}${makeCellXml(rightXml, 6200, 'FFFFFF')}</w:tr>`;
      });

      out.push(makeTableXml([hdrRow, ...dataRows]));
      out.push(makeParaXml('', { spaceAfter: 120 }));
    }

    // Append trailing forensic / dossier data tables cleanly
    for (const blk of blocks) {
      if (blk.type === 'data_table') emitDataTable(blk);
    }
    return out.join('');
  }

  // Linear studio styles
  let paraCounter = 0;
  for (const blk of blocks) {
    const bt = blk.type;
    const txt = blk.text || '';

    if (bt === 'production_cue' && styleKey === 'teleprompter') continue;

    if (bt === 'divider') {
      out.push(makeParaXml('', { spaceBefore: 80, spaceAfter: 80, bottomBorderColor: 'E3E3E2', bottomBorderSz: 4 }));
      continue;
    }

    if (bt === 'section_heading') {
      const lbl = styleKey === 'screenplay' ? txt.trim().toUpperCase() : `  ${(blk.cleanHeading || txt).trim()}`;
      out.push(
        makeParaXml(
          makeRunXml(lbl, {
            font: pal.headingFont,
            sizePt: styleKey === 'screenplay' ? 12 : 13.5,
            bold: true,
            color: pal.primary,
          }),
          {
            spaceBefore: 300,
            spaceAfter: 120,
            lineTwips: 260,
            keepNext: true,
            shading: styleKey === 'screenplay' ? null : pal.tint,
            leftBorderColor: styleKey === 'screenplay' ? null : pal.primary,
            leftBorderSz: 24,
          }
        )
      );
      continue;
    }

    if (bt === 'sub_heading') {
      out.push(
        makeParaXml(
          makeRunXml(txt.trim(), { font: pal.headingFont, sizePt: 12, bold: true, color: pal.primary }),
          { spaceBefore: 220, spaceAfter: 80, keepNext: true }
        )
      );
      continue;
    }

    if (bt === 'production_cue') {
      out.push(
        makeParaXml(
          makeRunsXml(blk.runs, txt, pal, ctx, { basePt: 9.5, forceItalic: true }),
          {
            spaceBefore: 100,
            spaceAfter: 80,
            leftIndent: 360,
            shading: 'F4F5F7',
            leftBorderColor: '94A3B8',
            leftBorderSz: 12,
          }
        )
      );
      continue;
    }

    if (bt === 'ref_callout') {
      out.push(
        makeParaXml(
          makeRunsXml(blk.runs, txt, pal, ctx, { basePt: 10, preserveOrigColors: preserveOrig }),
          {
            spaceBefore: 40,
            spaceAfter: 160,
            leftIndent: 500,
            shading: blk.refKind === 'quran' ? 'FBF7EC' : pal.tint,
            leftBorderColor: pal.accent,
            leftBorderSz: 18,
          }
        )
      );
      continue;
    }

    if (bt === 'arabic_quote') {
      out.push(
        makeParaXml(
          makeRunXml(txt, {
            font: 'Traditional Arabic',
            sizePt: 17,
            bold: true,
            color: pal.primary,
            rtl: true,
          }),
          {
            spaceBefore: 80,
            spaceAfter: 80,
            leftIndent: 500,
            rightIndent: 360,
            shading: pal.quoteTint,
            leftBorderColor: pal.primary,
            align: 'right',
            bidi: true,
          }
        )
      );
      continue;
    }

    if (bt === 'blockquote') {
      out.push(
        makeParaXml(
          makeRunsXml(blk.runs, txt, pal, ctx, {
            basePt: pal.bodyPt - 0.5,
            forceItalic: true,
            preserveOrigColors: preserveOrig,
          }),
          {
            spaceBefore: 80,
            spaceAfter: 120,
            leftIndent: styleKey === 'screenplay' ? 1150 : 500,
            rightIndent: styleKey === 'screenplay' ? 720 : 360,
            shading: styleKey === 'screenplay' ? null : pal.quoteTint,
            leftBorderColor: styleKey === 'screenplay' ? null : pal.primary,
          }
        )
      );
      continue;
    }

    if (bt === 'list_item') {
      const bullet = makeRunXml('•  ', { font: pal.bodyFont, sizePt: pal.bodyPt, bold: true, color: pal.primary });
      out.push(
        makeParaXml(
          bullet + makeRunsXml(blk.runs, txt.replace(/^(?:[-•]\s+)/, ''), pal, ctx, {
            basePt: pal.bodyPt - 0.5,
            preserveOrigColors: preserveOrig,
          }),
          { spaceAfter: 60, leftIndent: 360, lineTwips: pal.lineTwips }
        )
      );
      continue;
    }

    if (bt === 'data_table') {
      emitDataTable(blk);
      continue;
    }

    if (bt === 'image') continue;

    paraCounter += 1;
    const prefixXml =
      styleKey === 'dossier'
        ? makeRunXml(`[¶${String(paraCounter).padStart(3, '0')}]  `, {
            font: 'Courier New',
            sizePt: 8.5,
            bold: true,
            color: pal.accent,
          })
        : '';

    out.push(
      makeParaXml(
        prefixXml + makeRunsXml(blk.runs, txt, pal, ctx, { preserveOrigColors: preserveOrig }),
        {
          spaceAfter: styleKey === 'teleprompter' ? 200 : 160,
          lineTwips: pal.lineTwips,
        }
      )
    );
  }

  return out.join('');
}

function packageDocxZip(bodyInnerXml, hyperlinks) {
  const relEntries = [
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>',
    ...hyperlinks.map(
      ({ rId, url }) =>
        `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${escXml(url)}" TargetMode="External"/>`
    ),
  ].join('');

  const documentXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:document xmlns:w="${W_NS}" xmlns:r="${R_NS}">` +
    `<w:body>${bodyInnerXml}` +
    `<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>` +
    `</w:body></w:document>`;

  const stylesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:styles xmlns:w="${W_NS}">` +
    `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:rFonts w:ascii="Georgia" w:hAnsi="Georgia"/><w:sz w:val="23"/></w:rPr></w:style>` +
    `</w:styles>`;

  const contentTypesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>` +
    `<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>` +
    `</Types>`;

  const rootRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>` +
    `</Relationships>`;

  const docRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${relEntries}</Relationships>`;

  return zipSync(
    {
      '[Content_Types].xml': strToU8(contentTypesXml),
      '_rels/.rels': strToU8(rootRelsXml),
      'word/document.xml': strToU8(documentXml),
      'word/styles.xml': strToU8(stylesXml),
      'word/_rels/document.xml.rels': strToU8(docRelsXml),
    },
    { level: 6 }
  );
}

function createExportContext() {
  const hyperlinks = [];
  const urlMap = new Map();
  return {
    hyperlinks,
    registerHyperlink(url) {
      if (urlMap.has(url)) return urlMap.get(url);
      const rId = `rId${hyperlinks.length + 2}`;
      hyperlinks.push({ rId, url });
      urlMap.set(url, rId);
      return rId;
    },
  };
}

export function exportScriptToDocxBytes(scriptObj, styleOverride = null) {
  const ctx = createExportContext();
  const bodyXml = renderScriptBodyXml(scriptObj, ctx, styleOverride, false, '');
  return packageDocxZip(bodyXml, ctx.hyperlinks);
}

export function exportProjectCompendiumDocxBytes(projectObj, styleOverride = null) {
  const ctx = createExportContext();
  const scripts = projectObj?.scripts || [];
  const { pal } = scripts.length
    ? resolvePalette(scripts[0], styleOverride)
    : { pal: STYLE_PALETTES.editorial };

  const coverParts = [
    makeParaXml(
      makeRunXml('SCRIPTHOUSE STUDIO   •   MASTER COMPENDIUM EXPORT', {
        font: pal.headingFont,
        sizePt: 10,
        bold: true,
        color: pal.accent,
      }),
      { spaceAfter: 60 }
    ),
    makeParaXml(
      makeRunXml(projectObj?.name || 'Script Bank Compendium', {
        font: pal.headingFont,
        sizePt: 26,
        bold: true,
        color: pal.primary,
      }),
      { spaceAfter: 200, bottomBorderColor: pal.primary, bottomBorderSz: 20 }
    ),
  ];

  if (projectObj?.description) {
    coverParts.push(
      makeParaXml(
        makeRunXml(projectObj.description, { font: pal.bodyFont, sizePt: 11.5, italic: true, color: pal.muted }),
        { spaceAfter: 220 }
      )
    );
  }

  if (scripts.length) {
    const headers = ['#', 'Script Title', 'Words', 'Cut (175 WPM)', 'Raw (150 WPM)'];
    const widths = [660, 4800, 1300, 1300, 1300];
    const hdrRow = `<w:tr>${headers
      .map((h, i) =>
        makeCellXml(
          makeParaXml(makeRunXml(h, { font: pal.headingFont, sizePt: 9, bold: true, color: 'FFFFFF' }), {
            spaceAfter: 20,
            lineTwips: 240,
          }),
          widths[i],
          pal.primary
        )
      )
      .join('')}</w:tr>`;
    const rows = scripts.map((sc, idx) => {
      const m = sc.metrics || {};
      const vals = [
        String(idx + 1).padStart(2, '0'),
        sc.title || '',
        (m.spokenWords || 0).toLocaleString(),
        `${m.runtime175Min || 0} min`,
        `${m.runtime150Min || 0} min`,
      ];
      return `<w:tr>${vals
        .map((v, i) =>
          makeCellXml(
            makeParaXml(makeRunXml(v, { font: pal.headingFont, sizePt: 8.5, color: pal.text }), {
              spaceAfter: 20,
              lineTwips: 240,
            }),
            widths[i],
            idx % 2 === 0 ? 'FFFFFF' : pal.tint
          )
        )
        .join('')}</w:tr>`;
    });
    coverParts.push(makeTableXml([hdrRow, ...rows]));
  }

  const scriptParts = scripts.map((sc, idx) =>
    renderScriptBodyXml(sc, ctx, styleOverride, true, `SCRIPT ${String(idx + 1).padStart(2, '0')}: `)
  );

  return packageDocxZip(coverParts.join('') + scriptParts.join(''), ctx.hyperlinks);
}

export function exportScriptToMarkdown(scriptObj) {
  const lines = [`# ${scriptObj?.title || 'Untitled Script'}`, ''];
  for (const [k, v] of scriptObj?.metaRows || []) {
    lines.push(`- **${k}:** ${v}`);
  }
  if (scriptObj?.metaRows?.length) lines.push('', '---', '');

  for (const blk of scriptObj?.blocks || []) {
    const bt = blk.type;
    const txt = blk.text || '';
    if (bt === 'section_heading') lines.push(`## ${(blk.cleanHeading || txt).trim()}`, '');
    else if (bt === 'sub_heading') lines.push(`### ${txt.trim()}`, '');
    else if (bt === 'blockquote' || bt === 'arabic_quote') lines.push(`> ${txt}`, '');
    else if (bt === 'ref_callout') lines.push(`**${txt}**`, '');
    else if (bt === 'production_cue') lines.push(`*${txt}*`, '');
    else if (bt === 'list_item') {
      const pre = blk.ordered ? '1. ' : '- ';
      lines.push(`${pre}${txt.replace(/^(?:[-•]\s+|\d+\.\s+)/, '')}`);
    } else if (bt === 'divider') {
      lines.push('', '---', '');
    } else if (bt === 'data_table') {
      const rows = blk.rows || [];
      if (rows.length) {
        lines.push('');
        rows.forEach((r, idx) => {
          lines.push(`| ${r.map((c) => (c.text || '').replace(/\n/g, ' ')).join(' | ')} |`);
          if (idx === 0) lines.push(`| ${r.map(() => '---').join(' | ')} |`);
        });
        lines.push('');
      }
    } else {
      const parts = (blk.runs || [{ text: txt }]).map((r) => {
        const rt = r.text || '';
        if (!rt) return '';
        if (r.href) return `[${rt}](${r.href})`;
        if (r.bold && r.italic) return `***${rt}***`;
        if (r.bold) return `**${rt}**`;
        if (r.italic) return `*${rt}*`;
        return rt;
      });
      lines.push(parts.join(''), '');
    }
  }
  return `${lines.join('\n').trim()}\n`;
}
