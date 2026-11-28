/* 條款頁(terms.html、refund.html、privacy.html)與當次條款固定網址頁的共用解析:tools/build_legal.js 與 tools/test_legal.js 用。
   全部是純函式,只吃字串,不讀檔。
   - articleOf(html):<article class="lesson-view legal"> 的內容(找不到回空字串)。
   - plainLines(inner):條文的純文字,一段(或一款、一個標題)一行;目錄、退款政策頁的摘要段、「回首頁」不算。
     跟條文的文字檔(.md)去掉 # 之後的非空行一一對應,用來逐字比對(比對的工具不在這個程式庫)。
   - draftLines(md):條文文字檔的非空行(去掉行首 #、清單前的空白)。
   - units(inner, kind):每一條(點)的結構:id、標題、段落數、每一段後面的款目清單(款數、每款的目數)。
   - refsIn(inner, kind):條文裡指到本頁或另外兩份文件的條號(第幾條第幾項第幾款第幾目、隱私權政策第幾點)。法律名稱後面的不算。
   - cjk(s):國字數字(一到九百九十九)轉成數字。 */
const DIG = '一二三四五六七八九';

function cjk(s) {
  if (!s) return NaN;
  let n = 0, cur = 0;
  for (const ch of s) {
    const d = DIG.indexOf(ch);
    if (d >= 0) { cur = d + 1; continue; }
    if (ch === '十') { n += (cur || 1) * 10; cur = 0; continue; }
    if (ch === '百') { n += (cur || 1) * 100; cur = 0; continue; }
    return NaN;
  }
  return n + cur;
}

function articleOf(html) {
  const m = /<article class="lesson-view legal">([\s\S]*?)<\/article>/.exec(String(html || ''));
  return m ? m[1] : '';
}

const decode = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');

/* 去掉目錄、摘要段、回首頁之後,每個區塊元素(標題、段落、清單項目)一行;<br> 也換行 */
function plainLines(inner) {
  const s = String(inner || '')
    .replace(/<nav class="legal-toc"[\s\S]*?<\/nav>/g, '')
    .replace(/<section class="legal-sum"[\s\S]*?<\/section>/g, '')
    .replace(/<p class="legal-back">[\s\S]*?<\/p>/g, '')
    .replace(/<br\s*\/?>/g, '\n')
    .replace(/<\/?(?:h[1-6]|p|li|ol|ul|section|div)\b[^>]*>/g, '\n')
    .replace(/<[^>]+>/g, '');
  return decode(s).split('\n').map(x => x.trim()).filter(Boolean);
}

function draftLines(md) {
  return String(md || '').replace(/\r\n/g, '\n').split('\n').map(x => x.replace(/^#{1,6} /, '').trim()).filter(Boolean);
}

/* 每一條(點)的區塊:服務條款 h3[id^=t]、退款政策 h2[id^=r]、隱私權政策 h2[id^=p] */
const HEAD = { terms: /<h3 id="(t[\d-]+)">([^<]*)<\/h3>/g, refund: /<h2 id="(r\d+)">([^<]*)<\/h2>/g, privacy: /<h2 id="(p\d+)">([^<]*)<\/h2>/g };

function blocksOf(body) {
  /* 依序取出最上層的 <p>、<ol>、<h3> */
  const out = [];
  const re = /<(p|ol|h3)\b([^>]*)>/g;
  let m;
  while ((m = re.exec(body))) {
    const tag = m[1];
    const close = tag === 'ol' ? matchOl(body, m.index) : body.indexOf('</' + tag + '>', m.index);
    if (close < 0) break;
    const end = tag === 'ol' ? close : close + tag.length + 3;
    out.push({ tag, attrs: m[2], html: body.slice(m.index, end) });
    re.lastIndex = end;
  }
  return out;
}
/* 從 <ol 開始找對應的 </ol>(中間可以有巢狀的 ol),回 </ol> 之後的位置 */
function matchOl(s, from) {
  const re = /<(\/?)ol\b[^>]*>/g;
  re.lastIndex = from;
  let depth = 0, m;
  while ((m = re.exec(s))) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return re.lastIndex;
  }
  return -1;
}
/* 一個 <ol> 的每一項(最上層 li)底下有幾個目 */
function listItems(olHtml) {
  const inner = olHtml.replace(/^<ol[^>]*>/, '').replace(/<\/ol>$/, '');
  const items = [];
  let depth = 0, cur = null;
  const re = /<(\/?)(li|ol)\b[^>]*>/g;
  let m;
  while ((m = re.exec(inner))) {
    const open = !m[1];
    if (m[2] === 'ol') { depth += open ? 1 : -1; continue; }
    if (depth > 0) { if (open && cur) cur.subs++; continue; }
    if (open) { cur = { subs: 0, start: m.index }; items.push(cur); }
  }
  return items.map(x => x.subs);
}

function units(inner, kind) {
  const re = new RegExp(HEAD[kind].source, 'g');
  const heads = [];
  let m;
  while ((m = re.exec(inner))) heads.push({ id: m[1], title: m[2], at: m.index, end: re.lastIndex });
  return heads.map((h, i) => {
    const stop = i + 1 < heads.length ? heads[i + 1].at : inner.length;
    let body = inner.slice(h.end, stop);
    const cut = body.search(/<h2\b|<p class="legal-back">/);
    if (kind === 'terms' && cut >= 0) body = body.slice(0, cut);
    const paras = [];   // 每一項:{ lists: [每款的目數...] }
    const subs = [];    // 隱私權政策的(一)(二):{ title, items }
    blocksOf(body).forEach(b => {
      if (b.tag === 'h3') { subs.push({ title: b.html.replace(/<[^>]+>/g, ''), lists: [] }); return; }
      if (b.tag === 'p') { if (!/class="legal-info"/.test(b.attrs)) paras.push({ lists: [] }); return; }
      const cls = (/legal-([kmn])/.exec(b.attrs) || [])[1];
      const target = subs.length && kind === 'privacy' ? subs[subs.length - 1] : paras[paras.length - 1];
      if (target) target.lists.push({ cls, items: listItems(b.html) });
    });
    return { id: h.id, title: h.title, paras, subs };
  });
}

/* ---------- 交叉引用 ---------- */
const N = '[一二三四五六七八九十百]+';
const DOC_WORDS = { '退款政策': 'refund', '服務條款': 'terms', '隱私權政策': 'privacy', '本政策': null, '本契約': 'terms' };
const LAW = /(?:消費者保護法|民法|個人資料保護法|通訊交易解除權合理例外情事適用準則|民事訴訟法|營業稅法|商標法|公平交易法|同法|同條|施行細則)$/;
const REF = new RegExp('第(' + N + ')(條|點)(?:之(' + N + '))?((?:（' + N + '）)?)((?:\\d+\\.)?)((?:第' + N + '項)?)((?:第' + N + '款)?)((?:第' + N + '目)?)'
  + '|第(' + N + ')項((?:第' + N + '款)?)((?:第' + N + '目)?)|第(' + N + ')款((?:第' + N + '目)?)', 'g');
const num = s => cjk((/(?:第|（)([^項款目）]+)/.exec(s) || [])[1]);

/* 條文純文字(含標題外的每一段)裡的引用。每一句(到「。」為止)記著上一個指到的文件與條,沒寫文件名的接著用 */
function refsIn(inner, kind) {
  const out = [];
  const re = new RegExp(HEAD[kind].source, 'g');
  const heads = [];
  let m;
  while ((m = re.exec(inner))) heads.push({ id: m[1], at: m.index, end: re.lastIndex });
  heads.forEach((h, i) => {
    const text = plainLines(inner.slice(h.end, i + 1 < heads.length ? heads[i + 1].at : inner.length)).join('\n');
    text.split(/(?<=。)/).forEach(sentence => scanSentence(sentence, kind, h.id, out));
  });
  return out;
}
function scanSentence(s, kind, unitId, out) {
  let prev = null;   // 同一句裡上一個引用:{ doc, art, para, end, external }
  REF.lastIndex = 0;
  let m;
  while ((m = REF.exec(s))) {
    const before = s.slice(0, m.index);
    const word = Object.keys(DOC_WORDS).find(w => before.endsWith(w));
    /* 只隔著「、」「或」「及」「至」的,是同一串引用,接著用上一個的文件與條 */
    const chained = prev && /^(?:、|或|及|至)$/.test(s.slice(prev.end, m.index));
    const end = m.index + m[0].length;
    if (/前$|次$|同$/.test(before) || LAW.test(before) || (chained && prev.external && !word)) { prev = { external: true, end }; continue; }
    const doc = word ? (DOC_WORDS[word] || kind) : chained ? prev.doc : kind;
    const r = { from: unitId, doc, text: m[0] };
    if (m[1]) {
      if (m[2] === '點') { r.point = cjk(m[1]); r.sub = m[4] ? num(m[4]) : null; r.item = m[5] ? parseInt(m[5], 10) : null; }
      else { r.art = cjk(m[1]) + (m[3] ? '-' + cjk(m[3]) : ''); r.para = m[6] ? num(m[6]) : null; r.kuan = m[7] ? num(m[7]) : null; r.mu = m[8] ? num(m[8]) : null; }
    } else if (m[9]) { r.art = chained ? prev.art : null; r.para = cjk(m[9]); r.kuan = m[10] ? num(m[10]) : null; r.mu = m[11] ? num(m[11]) : null; }
    else { r.art = chained ? prev.art : null; r.para = chained ? prev.para : null; r.kuan = cjk(m[12]); r.mu = m[13] ? num(m[13]) : null; }
    if (!r.art && !r.point) r.doc = kind;
    prev = { doc: r.doc, art: r.art, para: r.para, end, external: false };
    out.push(r);
  }
}

module.exports = { cjk, articleOf, plainLines, draftLines, units, refsIn };
