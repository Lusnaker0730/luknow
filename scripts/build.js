#!/usr/bin/env node
/*
 * luknow static-site builder  (visual system v2 — site.css)
 * --------------------------------------------------------------
 * Single source of truth for articles: data/articles.json
 * Single source of truth for styling : site.css
 *
 * What it does:
 *   1. Load article records from data/articles.json
 *   2. Generate index.html (branded homepage incl. full article grid)
 *   3. Generate posts/<slug>.html (article pages, shared shell)
 *   4. Apply the shared shell (fonts + site.css + canonical header/footer)
 *      to every other root page, replacing their inline <style>/<header>/<footer>
 *   5. Regenerate sitemap.xml
 *
 * Usage:  node scripts/build.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BASE_URL = 'https://drluyy.com';
const OG_IMAGE = BASE_URL + '/og-image.png';
const GA_ID = 'G-BC1Z8X6BQT';
const TODAY = new Date().toISOString().slice(0, 10); // 建置當天日期(只在真的不知道日期時才用)
let ARTICLE_SLUGS = new Set();
let ARTICLES = [];
const BASE_PAGES = [
  { f: 'index.html',      changefreq: 'weekly',  priority: '1.0' },
  { f: 'posts.html',      changefreq: 'weekly',  priority: '0.9' },
  { f: 'trials.html',     changefreq: 'weekly',  priority: '0.9' },
  { f: 'guidelines.html', changefreq: 'monthly', priority: '0.8' },
  { f: 'meetings.html',   changefreq: 'weekly',  priority: '0.9' },
  { f: 'news.html',       changefreq: 'weekly',  priority: '0.9' },
  { f: 'health.html',     changefreq: 'monthly', priority: '0.8' },
  { f: 'prevention.html', changefreq: 'monthly', priority: '0.8' },
  { f: 'about.html',      changefreq: 'yearly',  priority: '0.7' },
  { f: 'privacy.html',    changefreq: 'yearly',  priority: '0.2' },
  { f: 'risk.html',       changefreq: 'monthly', priority: '0.8' },
  { f: 'cath.html',       changefreq: 'monthly', priority: '0.8' },
  { f: 'cath-aftercare.html', changefreq: 'monthly', priority: '0.9' },
  { f: 'cad.html',        changefreq: 'monthly', priority: '0.8' },
  { f: 'hf.html',         changefreq: 'monthly', priority: '0.8' },
  { f: 'htn.html',        changefreq: 'monthly', priority: '0.8' },
  { f: 'chol.html',       changefreq: 'monthly', priority: '0.8' },
  { f: 'stroke.html',     changefreq: 'monthly', priority: '0.8' },
  { f: 'afib.html',       changefreq: 'monthly', priority: '0.8' },
  { f: 'palpitations.html', changefreq: 'monthly', priority: '0.8' },
  { f: 'pvc.html',          changefreq: 'monthly', priority: '0.8' },
  { f: 'mi.html',         changefreq: 'monthly', priority: '0.8' },
  { f: 'dm.html',         changefreq: 'monthly', priority: '0.8' },
  { f: 'pad.html',        changefreq: 'monthly', priority: '0.8' },
  { f: 'dvt.html',        changefreq: 'monthly', priority: '0.8' },
  { f: 'mvp.html',        changefreq: 'monthly', priority: '0.8' },
  { f: 'as.html',         changefreq: 'monthly', priority: '0.8' },
  { f: 'tg.html',         changefreq: 'monthly', priority: '0.8' },
  { f: 'ckd.html',        changefreq: 'monthly', priority: '0.8' },
  { f: 'stent.html',      changefreq: 'monthly', priority: '0.8' },
  { f: 'heart-stent.html', changefreq: 'monthly', priority: '0.9' },
  { f: 'weight-loss-injection.html', changefreq: 'monthly', priority: '0.9' },
  { f: 'le8.html',        changefreq: 'monthly', priority: '0.8' },
  { f: 'coffee.html',     changefreq: 'monthly', priority: '0.8' },
  { f: 'lipoprotein-a.html', changefreq: 'monthly', priority: '0.8' },
  { f: 'ldl-apheresis.html', changefreq: 'monthly', priority: '0.8' },
  { f: 'vitamin-d.html',  changefreq: 'monthly', priority: '0.8' },
  { f: 'psvt.html',       changefreq: 'monthly', priority: '0.8' },
  { f: 'post-thrombotic.html', changefreq: 'monthly', priority: '0.8' },
  { f: 'fish-oil.html',    changefreq: 'monthly', priority: '0.8' },
  { f: 'metabolic-syndrome.html', changefreq: 'monthly', priority: '0.8' },
  { f: 'coronary-calcium.html', changefreq: 'monthly', priority: '0.8' },
  { f: 'cardiac-ct.html', changefreq: 'monthly', priority: '0.8' },
  { f: 'apob.html', changefreq: 'monthly', priority: '0.8' },
  { f: 'weight-loss-medications.html', changefreq: 'monthly', priority: '0.9' },
  { f: 'glp1-hair-loss.html', changefreq: 'monthly', priority: '0.9' },
  { f: 'low-diastolic-bp.html', changefreq: 'monthly', priority: '0.8' },
  { f: 'vasovagal-syncope.html', changefreq: 'monthly', priority: '0.8' },
  { f: 'cardio-oncology.html', changefreq: 'monthly', priority: '0.8' },
  { f: 'bp-meds-stop.html', changefreq: 'monthly', priority: '0.8' },
  { f: 'liver-statin.html', changefreq: 'monthly', priority: '0.8' },
  { f: 'apple-watch-afib.html', changefreq: 'monthly', priority: '0.8' },
  { f: 'bp-diagnosis.html', changefreq: 'monthly', priority: '0.8' },
  { f: 'adult-vaccines.html', changefreq: 'monthly', priority: '0.8' },
  { f: 'heart-lifestyle.html', changefreq: 'monthly', priority: '0.8' },
  { f: 'ldl-cumulative-exposure.html', changefreq: 'monthly', priority: '0.8' },
];
const ROOT_HTML = BASE_PAGES.map(p => p.f);
const TOPIC_PAGES = new Set(['cath.html', 'cath-aftercare.html', 'cad.html', 'hf.html', 'htn.html', 'chol.html', 'stroke.html', 'afib.html', 'palpitations.html', 'pvc.html', 'mi.html', 'dm.html', 'pad.html', 'dvt.html', 'mvp.html', 'as.html', 'tg.html', 'ckd.html', 'stent.html', 'heart-stent.html', 'weight-loss-injection.html', 'le8.html', 'coffee.html', 'lipoprotein-a.html', 'ldl-apheresis.html', 'vitamin-d.html', 'psvt.html', 'post-thrombotic.html', 'fish-oil.html', 'metabolic-syndrome.html', 'coronary-calcium.html', 'cardiac-ct.html', 'apob.html', 'weight-loss-medications.html', 'glp1-hair-loss.html', 'low-diastolic-bp.html', 'vasovagal-syncope.html', 'cardio-oncology.html', 'bp-meds-stop.html', 'liver-statin.html', 'apple-watch-afib.html', 'bp-diagnosis.html', 'adult-vaccines.html', 'heart-lifestyle.html', 'ldl-cumulative-exposure.html', 'prevention.html']);
// 每頁專屬社群分享圖：檔名 → img/og/<name>.png（衛教頁自動用 slug，其餘手列）
const OG_MAP = {};
for (const f of TOPIC_PAGES) OG_MAP[f] = f.replace('.html', '');
Object.assign(OG_MAP, {
  'index.html': 'index', 'posts.html': 'posts', 'trials.html': 'trials',
  'guidelines.html': 'guidelines', 'meetings.html': 'meetings', 'news.html': 'news',
  'health.html': 'health', 'about.html': 'about', 'clinic.html': 'clinic',
  'risk.html': 'risk', 'quizzes.html': 'quizzes', 'featured.html': 'featured',
  'quiz-fish-oil.html': 'quiz-fish-oil', 'quiz-heart-stent.html': 'quiz-heart-stent',
  'quiz-lipoprotein-a.html': 'quiz-lipoprotein-a', 'quiz-vitamin-d.html': 'quiz-vitamin-d',
  'featured/coffee-and-heart.html': 'coffee-and-heart',
  'featured/resorbable-stent.html': 'resorbable-stent',
  'featured/aha-cholesterol-guideline-top10.html': 'aha-cholesterol-guideline-top10',
});
const TOPNAV = [
  ['posts.html', '全部'],
  ['topics.html', '依主題'],
  ['trials.html', '臨床試驗'],
  ['guidelines.html', '臨床指南'],
  ['meetings.html', '會議重點'],
  ['news.html', '醫療新知'],
  ['health.html', '衛教'],
  ['quizzes.html', '測驗'],
  ['videos.html', '短影音'],
  ['clinic.html', '門診時刻表'],
  ['risk.html', '風險計算'],
  ['about.html', '醫師介紹'],
];

// 分類頁 → 對應的文章 tagCls（卡片與計數由 build 依 articles.json 自動生成）
const CATEGORY_PAGES = {
  'trials.html':     ['trial'],
  'guidelines.html': ['guideline'],
  'meetings.html':   ['meeting', 'podcast'],
  'news.html':       ['news'],
};

// 門診時刻表 — single source of truth (drives clinic.html + homepage band)
const CLINIC = {
  hospital: '台北台安醫院',
  dept: '心臟內科',
  doctor: '呂侑穎 醫師',
  amTime: '09:00–12:00',
  pmTime: '14:00–17:00',
  // weekly recurring sessions
  sessions: [
    { day: '週一', period: '下午', time: '14:00–17:00' },
    { day: '週二', period: '上午', time: '09:00–12:00', note: '8月起' },
    { day: '週三', period: '下午', time: '14:00–17:00' },
    { day: '週四', period: '下午', time: '14:00–17:00' },
    { day: '週日', period: '上午', time: '09:00–12:00', note: '隔週' },
  ],
  // Sunday clinics every other week (隔週), from 2026-10-11 (every 14 days)
  sundayDates: ['2026-12-06', '2026-12-20',
    '2027-01-03', '2027-01-17', '2027-01-31', '2027-02-14', '2027-02-28',
    '2027-03-14', '2027-03-28'],
  sundayPeriodLabel: '2026 年 12 月–2027 年 3 月',
};

const slug = id => id.replace(/^article-/, '');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const write = (f, c) => fs.writeFileSync(path.join(ROOT, f), c);
const escHtml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// 把已跳脫的內文中的純文字 http(s) 連結轉成可點的 <a>(URL 中的 & 此時已是 &amp;)
// 結尾的中英文標點不吞進網址;連結一律新分頁開啟並帶 noopener
const autoLink = s => String(s).replace(
  /(https?:\/\/[^\s<>"，。、；）)】」]+)/g,
  '<a href="$1" target="_blank" rel="noopener">$1</a>'
);
const escAttr = s => escHtml(s).replace(/"/g, '&quot;');
// 2026-12-31 長者閱讀改版:文章內文(已跳脫、已 autoLink 的 pre-wrap 純文字)的版面包裝。
// 「▎xxx」整行 → <span class="sec-h">(段落標題,放大加粗);整行「━━━」→ <span class="sec-hr">(CSS 畫線,不溢出)。
// 只加標籤、不改任何文字,換行字元也全部保留:緊貼區塊的換行/空行包進 <span class="bk">,
// 新版 site.css 把 .bk 隱藏、改由 margin 控制間距;舊版(快取的)site.css 不認得這些 class,畫面就跟改版前一樣。
// 第二階段(2026-12-31):
//   ・「▎」段落標題依序給 id="sec-1"、"sec-2"…(文章目錄錨點;不用中文 id)
//   ・沒有「▎」的小標(整行【…】,或空行後、緊接列點的短行)→ <span class="sub-h">(行內加粗,不是區塊,換行不受影響)
//   ・「・」列點 → <span class="li">(inline-block 懸掛縮排;換行後對齊列點後的文字)
//   以上都只加標籤,文字與換行逐字不變。
const plainLine = s => String(s).replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const SUBH_LIST = /^\s*([・•‧·✓✗✔✘→\-\*]|[①-⑳]|\d+[\.、)）]|[(（]\d+[)）])/;
const isSecLine = s => /^▎/.test(s) || /^━{3,}\s*$/.test(s);
// 保守規則(全部 164 篇的判定清單與抽查見 PR 說明):
//   A. 整行是【…】(括號內 1–30 字,行首行尾沒有空白)
//   B. 前一行是空行/段落標題/分隔線/文章開頭,本行 ≤16 字、不以列點或數字開頭、不以標點結尾、不含句號逗號與網址,
//      而且下一行緊接列點(・ ✓ ① 1. …)或下一行是空行
function isSubHead(lines, i) {
  const l = plainLine(lines[i]), s = l.trim();
  if (!s || l !== s || isSecLine(s)) return false;
  if (/^【[^】\n]{1,30}】$/.test(s)) return true;
  if (s.length > 16 || SUBH_LIST.test(s) || /^[\d０-９「『"(（※>]/.test(s) || /[。！？!?，,、；;…：:」』]$/.test(s) || /[。，]/.test(s) || s.includes('http')) return false;
  if (!/^[\w\u3400-\u9fff\s()（）/／+＋\-–·．.&%:：、µ≥≤<>=~—]+$/u.test(s)) return false;
  const prev = i === 0 ? '' : plainLine(lines[i - 1]);
  if (!(i === 0 || prev.trim() === '' || isSecLine(prev.trim()))) return false;
  if (i + 1 >= lines.length) return false;
  const nxt = plainLine(lines[i + 1]);
  return nxt.trim() === '' || SUBH_LIST.test(nxt);
}
const fmtLine = (lines, i) => {
  const line = lines[i];
  if (isSubHead(lines, i)) return `<span class="sub-h" role="heading" aria-level="3">${line}</span>`;
  const m = line.match(/^(\s*)(・[\s\S]*)$/);
  if (m) return `${m[1]}<span class="li">${m[2]}</span>`;
  return line;
};
// 文章目錄用:依序列出「▎」段落標題(id 與 fmtBody 給的一致)
const secHeadings = html => String(html).split('\n').filter(l => /^▎/.test(l))
  .map((l, i) => ({ id: `sec-${i + 1}`, text: plainLine(l).replace(/^▎\s*/, '').trim() }));
// 長文章(≥3 個段落標題,或內文 >3000 字且至少 2 個)才放目錄;「先講重點/先講結論/先講答案/一句話重點」排第一個
function tocBlock(html, rawBody) {
  let hs = secHeadings(html).filter(h => h.text);
  if (!(hs.length >= 3 || (String(rawBody || '').length > 3000 && hs.length >= 2))) return '';
  const k = hs.findIndex(h => /^(先講|一句話重點)/.test(h.text));
  if (k > 0) hs = [hs[k], ...hs.slice(0, k), ...hs.slice(k + 1)];
  return `<nav class="toc" id="toc" aria-label="文章目錄">
<details open>
<summary class="toc-sum"><span class="toc-t">這篇在講什麼</span><span class="toc-hint">點標題,直接跳過去</span></summary>
<ul>
${hs.map(h => `<li><a href="#${h.id}">${escHtml(h.text)}</a></li>`).join('\n')}
</ul>
</details>
</nav>
`;
}
// 第三階段(2026-12-31):參考文獻段預設收合
//   段落開頭:整行是「(▎)參考文獻 / 參考資料 / 資料來源 / 參考文獻與資料來源 / 來源」(可接冒號或括號說明)
//   段落結尾:往下吃到「▎ 下一個段落標題」「━━━ 分隔線」「⚠」「延伸閱讀」「作者:」「本文…」之前;
//             遇到空行時,只有下一個非空行是編號(1. )、列點(・)或「內文引用/延伸參考」小標才繼續
//   延伸閱讀不收。只包 <details>,文字一個字都不刪;判定清單見 ops/elder-ux/stage3/refs-list.tsv
const REF_HEAD = /^(▎\s*)?(參考文獻與資料來源|參考文獻|參考資料|資料來源|來源)\s*[:：]?\s*([(（][^\n]*[)）])?\s*[:：]?$/;
const REF_SUB = /^(內文引用|延伸參考)[^:：]{0,30}[:：]$/;
const REF_ITEM = /^\s*(\d+[\.、)）]|・|•)/;
const REF_STOP = /^\s*(▎|━{3,}|⚠|延伸(閱讀|收聽|觀看|資源)|作者\s*[:：]|本文)/;
function refRanges(lines) {
  const L = lines.map(plainLine), out = [];
  for (let i = 0; i < L.length; i++) {
    if (L[i] !== L[i].trim() || !REF_HEAD.test(L[i])) continue;
    let end = i, j = i + 1;
    while (j < L.length) {
      const s = L[j].trim();
      if (!s) {
        let k = j; while (k < L.length && !L[k].trim()) k++;
        if (k < L.length && !REF_STOP.test(L[k]) && (REF_ITEM.test(L[k]) || REF_SUB.test(L[k].trim()))) { j = k; continue; }
        break;
      }
      if (REF_STOP.test(s) || REF_HEAD.test(s)) break;
      end = j; j++;
    }
    if (end > i) {
      const body = L.slice(i + 1, end + 1).map(s => s.trim()).filter(Boolean);
      const num = body.filter(s => /^\d+[\.、)）]/.test(s)).length;
      const bul = body.filter(s => /^[・•]/.test(s)).length;
      const plain = body.filter(s => !REF_SUB.test(s));
      const n = num && bul ? 0 : num || bul || (plain.every(s => /https?:|doi|PMID|\(\d{4}\)|(19|20)\d\d/i.test(s)) ? plain.length : 0);
      out.push({ s: i, e: end, n, label: /^(▎\s*)?(資料來源|來源)/.test(L[i]) ? '資料來源' : /^(▎\s*)?參考資料/.test(L[i]) ? '參考資料' : '參考文獻' });
    }
    i = end;
  }
  return out;
}
// summary 的可朗讀名稱固定為「參考文獻(共 N 筆)」,展開/收合狀態由瀏覽器原生宣告;「點開看/點這裡收起」只給眼睛看(aria-hidden)
const REF_ACT = '<span class="refs-act">點開看</span><span class="refs-act-x" hidden>點這裡收起</span>';
const refSummary = r => `<summary class="refs-sum"><span class="refs-arr" aria-hidden="true"></span><span class="refs-t">${r.label}</span><span class="refs-n">${r.n ? `(共 ${r.n} 筆<span aria-hidden="true">,${REF_ACT}</span>)` : `<span aria-hidden="true">(${REF_ACT})</span>`}</span></summary>`;
const fmtBody = html => {
  const lines = String(html).split('\n');
  const items = lines.map((line, i) => {
    if (/^━{3,}\s*$/.test(line)) return { b: 'hr', h: line };
    if (/^▎/.test(line)) return { b: 'h', h: line };
    return { t: line, f: fmtLine(lines, i) };
  });
  const refs = refRanges(lines);
  refs.forEach((r, k) => { items[r.s].refStart = { ...r, id: k ? `refs-${k + 1}` : 'refs' }; items[r.e].refEnd = true; });
  const isBlank = it => it.t !== undefined && it.t.trim() === '';
  let out = '', seenContent = false, i = 0, secN = 0;
  while (i < items.length) {
    const it = items[i];
    if (it.refStart) out += `<details class="refs" id="${it.refStart.id}">${refSummary(it.refStart)}<div class="refs-body">`;
    if (it.b) {
      const first = !seenContent ? ' sec-first' : '';
      out += it.b === 'hr'
        ? `<span class="sec-hr${first}" aria-hidden="true">${it.h}</span>`
        : `<span class="sec-h${first}" id="sec-${++secN}" role="heading" aria-level="2">${it.h}</span>`;
    } else out += it.f;
    if (it.refEnd) out += '</div></details>';
    if (!isBlank(it)) seenContent = true;
    if (i === items.length - 1) break;
    // 找下一個非空行;中間的空行連同換行字元一起處理
    let j = i + 1; while (j < items.length && isBlank(items[j]) && j < items.length - 1) j++;
    // 換行與空行內容(可能含空白/Tab)依原順序交錯串回,確保逐字不變
    const run = items.slice(i + 1, j).map(x => '\n' + x.t).join('') + '\n';
    const touchesBlock = !!(it.b || items[j].b || it.refEnd || items[j].refStart);
    out += touchesBlock ? `<span class="bk">${run}</span>` : run;
    i = j;
  }
  return out;
};
const decodeEnt = s => String(s).replace(/&rarr;/g, '→').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&middot;/g, '·').replace(/&le;/g, '≤').replace(/&ge;/g, '≥');
const toDesc = s => decodeEnt(String(s).replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim().slice(0, 150);

function loadArticles() {
  const dataPath = path.join(ROOT, 'data', 'articles.json');
  if (!fs.existsSync(dataPath)) throw new Error('data/articles.json not found');
  return JSON.parse(fs.readFileSync(dataPath, 'utf8'));
}

// Weekly featured reading — curated external reads (Chinese 導讀 + link to source)
function loadFeatured() {
  const dataPath = path.join(ROOT, 'data', 'featured.json');
  if (!fs.existsSync(dataPath)) return [];
  return JSON.parse(fs.readFileSync(dataPath, 'utf8'));
}

// 衛教短影音 — data/videos.json(新的放最前面);影片檔與封面在 video/<slug>.mp4 / .jpg
function loadVideos() {
  const dataPath = path.join(ROOT, 'data', 'videos.json');
  if (!fs.existsSync(dataPath)) return [];
  return JSON.parse(fs.readFileSync(dataPath, 'utf8'));
}

// 主題專區(例如瘦瘦針專區)— data/hubs.json → <slug>.html;收錄的文章/衛教頁會自動加上「收錄於專區」連結
function loadHubs() {
  const dataPath = path.join(ROOT, 'data', 'hubs.json');
  if (!fs.existsSync(dataPath)) return [];
  return JSON.parse(fs.readFileSync(dataPath, 'utf8'));
}
let HUBS = [];
// 主題標籤(2026-12-11)— data/topics.json:topics=[{slug,name,desc,hubs}]、pages={衛教頁: [主題slug...]}(第一個=主要主題)
// 文章的主題在 articles.json 的 topics 欄位(1–3 個,第一個=主要主題);build 產生 topics/<slug>.html 與 topics.html
let TOPICS = [];
const MAX_TOPICS = 17; // 主題數上限(2026-12-11 呂哥:15→17,加女性健康、睡眠);篩選列與主題總覽以此為準
let TOPIC_BY = {};
let PAGE_TOPICS = {};
function loadTopics() {
  const p = path.join(ROOT, 'data', 'topics.json');
  if (!fs.existsSync(p)) throw new Error('data/topics.json not found');
  const d = JSON.parse(fs.readFileSync(p, 'utf8'));
  TOPICS = d.topics;
  TOPIC_BY = Object.fromEntries(TOPICS.map(t => [t.slug, t]));
  PAGE_TOPICS = d.pages || {};
  // 主題頁分享卡(scripts/gen-og.js 產 img/og/topic-<slug>.png、topics.png;沒產就沿用通用圖)
  OG_MAP['topics.html'] = 'topics';
  for (const t of TOPICS) OG_MAP[`topics/${t.slug}.html`] = `topic-${t.slug}`;
}
// 每篇文章都要有 1–3 個有效主題;topics.json 的衛教頁要存在,否則 build 失敗(比照 assertPostDates)
function assertTopics(articles) {
  const bad = [];
  for (const a of articles) {
    if (!Array.isArray(a.topics) || !a.topics.length) { bad.push(`${a.slug}: articles.json 缺 topics(1–3 個主題 slug,見 data/topics.json)`); continue; }
    if (a.topics.length > 3) bad.push(`${a.slug}: topics 超過 3 個`);
    for (const t of a.topics) if (!TOPIC_BY[t]) bad.push(`${a.slug}: 未知主題「${t}」`);
    if (new Set(a.topics).size !== a.topics.length) bad.push(`${a.slug}: topics 重複`);
  }
  for (const [f, ts] of Object.entries(PAGE_TOPICS)) {
    if (!fs.existsSync(path.join(ROOT, f))) bad.push(`topics.json pages: 找不到 ${f}`);
    for (const t of ts) if (!TOPIC_BY[t]) bad.push(`topics.json pages ${f}: 未知主題「${t}」`);
  }
  for (const t of TOPICS) for (const h of (t.hubs || [])) if (!HUBS.some(x => x.slug === h)) bad.push(`topics.json ${t.slug}: 找不到專區 ${h}`);
  if (TOPICS.length > MAX_TOPICS) bad.push(`topics.json 主題 ${TOPICS.length} 個,超過上限 ${MAX_TOPICS}(要加主題先改 MAX_TOPICS)`);
  if (bad.length) { console.error('  ✗ assertTopics:\n    ' + bad.join('\n    ')); process.exit(1); }
  console.log(`  ✓ assertTopics: ${articles.length} posts 都有主題、${Object.keys(PAGE_TOPICS).length} 個衛教頁對應 ${TOPICS.length} 個主題`);
}
const postsInTopic = slug => ARTICLES.filter(a => (a.topics || []).includes(slug)).sort((x, y) => (y.date || '').localeCompare(x.date || ''));
const pagesInTopic = slug => Object.entries(PAGE_TOPICS).filter(([, ts]) => ts.includes(slug)).sort((x, y) => (x[1][0] === slug ? 0 : 1) - (y[1][0] === slug ? 0 : 1)).map(([f]) => f);
function topicChips(topics, prefix) {
  return `<div class="topic-chips"><span class="tc-label">主題</span>${(topics || []).map(t => TOPIC_BY[t]).filter(Boolean).map(t => `<a class="topic-chip" href="${prefix}topics/${t.slug}.html">${escHtml(t.name)}</a>`).join('')}</div>`;
}
// health.html 卡片 → { 'afib.html': {title, desc, cat, tag} }(衛教頁標題/說明的單一事實來源)
let HEALTH_CARDS = null;
function healthCards() {
  if (HEALTH_CARDS) return HEALTH_CARDS;
  HEALTH_CARDS = {};
  const h = read('health.html');
  for (const m of h.matchAll(/<a class="card" href="([^"]+)" data-cat="([^"]+)">([\s\S]*?)<\/a>/g)) {
    const g = re => { const x = m[3].match(re); return x ? decodeEnt(x[1]).trim() : ''; };
    HEALTH_CARDS[m[1]] = { cat: m[2], tag: g(/class="card-tag [^"]*">([^<]*)</), title: g(/class="card-title">([^<]*)</), desc: g(/class="card-subtitle">([^<]*)</) };
  }
  return HEALTH_CARDS;
}
function pageCardInfo(f) {
  const c = healthCards()[f];
  if (c) return c;
  const html = read(f);
  const t = (html.match(/<title>([^<]*)<\/title>/) || [, f])[1].split(' — ')[0].trim();
  const d = (html.match(/name="description" content="([^"]*)"/) || [, ''])[1];
  return { cat: 'prevent', tag: '衛教', title: decodeEnt(t), desc: decodeEnt(d) };
}
const hubsFor = ref => HUBS.filter(h => h.sections.some(sec => (sec.items || []).some(it => it.post === ref || it.page === ref)));
function hubBanner(h, prefix) {
  return `<a class="hub-banner" href="${prefix}${h.slug}.html"><span class="hb-kicker">收錄於專區</span><span class="hb-title">${escHtml(h.title)}</span><span class="hb-text">${escHtml(h.bannerText || '')}</span><span class="hb-go">前往專區 &rarr;</span></a>`;
}

// 首頁「最新更新文章」——手動指定一篇（可為衛教頁或文章，跨來源）；
// 讀不到 data/latest.json 時 fallback 回 articles.json 第一篇。
function loadLatest() {
  const dataPath = path.join(ROOT, 'data', 'latest.json');
  if (!fs.existsSync(dataPath)) return null;
  return JSON.parse(fs.readFileSync(dataPath, 'utf8'));
}

// ---------------------------------------------------------------------------
// shared shell pieces
// ---------------------------------------------------------------------------
// Google Fonts:只載 CSS 真的用到的字重(Serif TC 500/700、Sans TC 400/500/700;Fraunces 可變字重 400–700),
// 並改成非阻塞載入(preload + media=print onload),noscript 保底;display=swap 維持。
// 600 會落到 700、800 落到 700,跟原本瀏覽器的字重對應一樣。
const FONT_CSS_URL = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400..700&family=Noto+Serif+TC:wght@500;700&family=Noto+Sans+TC:wght@400;500;700&display=swap';
const fontLinks = url => `<link rel="preload" as="style" href="${url}">
<link rel="stylesheet" href="${url}" media="print" onload="this.media='all'">
<noscript><link rel="stylesheet" href="${url}"></noscript>`;
const FONT_LINKS = fontLinks(FONT_CSS_URL);
// 每頁字型子集:Google Fonts 的 text= 只回傳該頁用到的字(仍是可變字重字型,各字重照常)。
// 首頁字型由 ~3.5 MB 降到 ~0.5 MB。字太多(Google 約 800 字以上就忽略 text=)或頁面會用 JS 載入外部文字
// (search.html)就用完整字型。文字來源:<body> 文字 + 行內 script + 引用的本地 .js,加全部 ASCII。
const FONT_TEXT_MAX = 780;       // text= 字數上限(實測 Google 超過約 800 字就整個忽略 text=,退回完整字型)
const FONT_FULL_PAGES = new Set(['search.html']);
const decodeAllEnt = s => s.replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d))
  .replace(/&(nbsp|amp|lt|gt|quot|apos|rarr|larr|middot|le|ge|times|hellip|mdash|ndash|deg|plusmn|micro|copy|reg);/g, (m, n) => ({ nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", rarr: '→', larr: '←', middot: '·', le: '≤', ge: '≥', times: '×', hellip: '…', mdash: '—', ndash: '–', deg: '°', plusmn: '±', micro: 'µ', copy: '©', reg: '®' })[n]);
function pageFontUrl(file, html) {
  if (FONT_FULL_PAGES.has(file)) return FONT_CSS_URL;
  let body = html.replace(/<head>[\s\S]*?<\/head>/, '').replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '');
  // 字級列與回頂按鈕用系統字型(site.css .fs-bar/.to-top),不佔字型子集名額(2026-12-31 長者閱讀二)
  body = body.replace(/<!--elder-ui-->[\s\S]*?<!--\/elder-ui-->/g, '').replace(/<summary class="toc-sum">[\s\S]*?<\/summary>/g, '').replace(/<a class="toc-jump"[^>]*>[\s\S]*?<\/a>/g, '')
    .replace(/<summary class="refs-sum">[\s\S]*?<\/summary>/g, ''); // 參考文獻收合鈕也用系統字型(長者閱讀三)
  for (const m of html.matchAll(/<script[^>]*\ssrc="([^"]+\.js)"/g)) {
    const p = path.join(ROOT, path.dirname(file), m[1]);
    if (!/^https?:/.test(m[1]) && fs.existsSync(p)) body += fs.readFileSync(p, 'utf8');
  }
  const set = new Set();
  for (let i = 0x20; i < 0x7f; i++) set.add(String.fromCharCode(i));
  for (const ch of decodeAllEnt(body.replace(/<[^>]+>/g, ' '))) if (ch.codePointAt(0) > 0x7e) set.add(ch);
  if (set.size > FONT_TEXT_MAX) return FONT_CSS_URL;
  return `${FONT_CSS_URL}&text=${encodeURIComponent([...set].sort().join(''))}`;
}
function headLinks(prefix) {
  return `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
${FONT_LINKS}
<link rel="stylesheet" href="${prefix}site.css">`;
}
function shellHeader(active, prefix) {
  const links = TOPNAV.map(([href, label]) =>
    `<a href="${prefix}${href}"${active === href ? ' class="active"' : ''}>${label}</a>`).join('\n');
  return `<header>
<div class="wrap nav-row">
<a href="${prefix}index.html" class="brand"><span class="mark">台安醫院<span class="dept">心臟內科</span><em>。</em>呂侑穎醫師<em>。</em>臨床筆記</span><span class="sub">Cardiology Notes</span></a>
<input type="checkbox" id="nav-check" class="nav-check" aria-label="選單" aria-controls="topnav">
<label for="nav-check" class="nav-burger"><span></span><span></span><span></span></label>
<nav class="top" id="topnav">
${links}
<a href="${prefix}search.html" class="nav-search" aria-label="站內搜尋">🔍 搜尋</a>
<a href="${prefix}health.html" class="cta">探索衛教 →</a>
</nav>
</div>
</header>`;
}
function shellFooter(prefix) {
  return `<footer>
<div class="foot-grid">
<div>
<div class="fmark">台安醫院<span class="dept">心臟內科</span><em>。</em>呂侑穎醫師<em>。</em>臨床筆記</div>
<p>心臟醫學的臨床筆記與實證衛教，整理自 ACC／AHA／ESC 等國際會議與指南。內容依公開醫療資源整理，不構成個別診療建議。</p>
</div>
<div class="col">
<h2>內容</h2>
<a href="${prefix}trials.html">臨床試驗</a>
<a href="${prefix}guidelines.html">臨床指南</a>
<a href="${prefix}meetings.html">會議重點</a>
<a href="${prefix}news.html">醫療新知</a>
<a href="${prefix}featured.html">每周精選閱讀</a>
<a href="${prefix}videos.html">衛教短影音</a>
<a href="${prefix}clinic.html">門診時刻表</a>
<a href="${prefix}risk.html">風險計算器</a>
<a href="${prefix}about.html">醫師介紹</a>
<a href="${prefix}posts.html">全部文章</a>
<a href="${prefix}topics.html">依主題瀏覽</a>
</div>
<div class="col">
<h2>衛教</h2>
<a href="${prefix}health.html">衛教專區</a>
<a href="${prefix}glp1.html">瘦瘦針專區</a>
<a href="${prefix}cholesterol.html">膽固醇專區</a>
<a href="${prefix}blood-pressure.html">高血壓專區</a>
<a href="${prefix}longevity.html">長壽專區</a>
<a href="${prefix}le8.html">保健八要素</a>
</div>
</div>
<div class="foot-bottom">
<span>© 2026 台安醫院心臟內科。呂侑穎醫師。臨床筆記</span>
<span>內容僅供衛教與學術參考，不構成臨床診療建議・<a href="${prefix}privacy.html">隱私權政策</a></span>
</div>
</footer>`;
}
function navActiveFor(f) {
  if (TOPNAV.some(([h]) => h === f)) return f;
  if (TOPIC_PAGES.has(f)) return 'health.html';
  return null;
}

// ---------------------------------------------------------------------------
// homepage
// ---------------------------------------------------------------------------
function renderFeaturedBand(featured) {
  if (!featured || !featured.length) return '';
  const f = featured[0];
  const toPost = !!featuredCanonical(f);
  return `<section class="band">
<div class="wrap">
<div class="sec-head">
<div><div class="kicker">Weekly Reading</div><h2>每周精選閱讀</h2></div>
<a href="featured.html" class="more">看全部精選 →</a>
</div>
<a class="weekly-card" href="${featuredHref(f)}">
<div class="weekly-badge"><span class="wk">本周</span><span class="lbl">精選</span></div>
<div class="weekly-body">
<span class="card-tag reading">${escHtml(f.tagLabel || '精選閱讀')}</span>
<h3 class="weekly-title">${escHtml(f.title)}</h3>
<p class="weekly-lead">${escHtml(f.lead || '')}</p>
<div class="weekly-meta"><span>來源 ${escHtml(f.sourceLabel || f.source || '')}</span><span>${escHtml(f.date || '')}</span></div>
<span class="read-btn">${toPost ? '讀全文 →' : '讀重點導讀 →'}</span>
</div>
</a>
</div>
</section>`;
}

function renderHome(articles, featured, latest) {
  // 最新更新文章：手動指定（latest.json，可跨衛教頁／文章，可為單篇或最多兩篇陣列）；
  // 沒有指定時 fallback 回最新的兩篇文章。
  const fallbackFrom = a => ({
    href: `posts/${a.slug}.html`, tagCls: a.tagCls,
    tagLabel: a.tagLabel, title: a.title, subtitle: a.subtitle, date: ''
  });
  let latestList;
  if (Array.isArray(latest)) latestList = latest;
  else if (latest) latestList = [latest];
  else latestList = articles.slice(0, 2).map(fallbackFrom);
  latestList = latestList.filter(Boolean).slice(0, 2);

  // 有短影音的文章(videos.json 的 article 欄位對到 href):卡片右側放直式縮圖,點了進文章看影片
  const vidByHref = {};
  for (const v of loadVideos()) if (v.article && !vidByHref[v.article] && fs.existsSync(path.join(ROOT, 'video', `${v.slug}.jpg`))) vidByHref[v.article] = v;
  const latestCards = latestList.map(L => { const V = vidByHref[L.href]; return `<a class="card${V ? ' has-video' : ''}" href="${L.href}">
<div class="card-header">${V ? `
<div class="card-vthumb"><img class="vthumb" src="video/${V.slug}.jpg" alt="${escHtml(V.title)} 短影音" loading="lazy" width="540" height="960"><span class="card-vplay">▶ 短影音${V.duration ? ' ' + escHtml(V.duration) : ''}</span></div>` : ''}
<span class="card-tag ${L.tagCls}">${escHtml(L.tagLabel)}</span>
<div class="card-title">${escHtml(L.title)}</div>
<div class="card-subtitle">${escHtml(L.subtitle || '')}</div>
<div class="card-meta">${L.date ? `<span>${escHtml(L.date)}</span>` : ''}</div>
</div>
<div class="card-footer"><span class="read-btn">${V ? '看影片與全文 →' : '閱讀全文 →'}</span></div>
</a>`; }).join('\n');

  // 下方「所有文章」列表去掉已在「最新更新」出現的,避免重複
  const latestHrefs = new Set(latestList.map(L => L.href));
  const cards = articles
    .filter(a => !latestHrefs.has(`posts/${a.slug}.html`))
    .slice(0, 4).map(a => { const V = vidByHref[`posts/${a.slug}.html`]; return `<a class="card${V ? ' has-video' : ''}" href="posts/${a.slug}.html">
<div class="card-header">${V ? `
<div class="card-vthumb"><img class="vthumb" src="video/${V.slug}.jpg" alt="${escHtml(V.title)} 短影音" loading="lazy" width="540" height="960"><span class="card-vplay">▶ 短影音${V.duration ? ' ' + escHtml(V.duration) : ''}</span></div>` : ''}
<span class="card-tag ${a.tagCls}">${escHtml(a.tagLabel)}</span>
<div class="card-title">${escHtml(a.title)}</div>
<div class="card-subtitle">${escHtml(a.subtitle)}</div>
<div class="card-meta">${(a.meta || []).map(s => `<span>${escHtml(s)}</span>`).join('')}</div>
</div>
<div class="card-footer"><span class="read-btn">${V ? '看影片與全文 →' : '閱讀全文 →'}</span></div>
</a>`; }).join('\n');

  const jsonld = {
    '@context': 'https://schema.org', '@type': 'WebSite',
    name: '台安醫院心臟內科。呂侑穎醫師。臨床筆記',
    alternateName: ['呂侑穎醫師', '呂侑穎醫師 臨床筆記', '呂侑穎'],
    description: '整理自 ACC、AHA、ESC 等國際會議與指南的心臟醫學重點，以及實證衛教，用準確、好讀的繁體中文呈現。',
    url: BASE_URL + '/', inLanguage: 'zh-TW',
    author: { '@type': 'Person', name: '呂侑穎', jobTitle: '心臟內科醫師', url: `${BASE_URL}/about.html`, sameAs: ['https://www.tahsda.org.tw/doctors/doctorcard.php?doctorid=058', 'https://www.threads.com/@aluminum001'] },
    publisher: { '@type': 'Person', name: '呂侑穎', jobTitle: '心臟內科醫師', url: `${BASE_URL}/about.html`, sameAs: ['https://www.tahsda.org.tw/doctors/doctorcard.php?doctorid=058', 'https://www.threads.com/@aluminum001'] },
  };

  return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>台安醫院心臟內科。呂侑穎醫師。臨床筆記 — 心臟醫學．臨床筆記與衛教</title>
<meta name="description" content="台安醫院心臟內科。呂侑穎醫師。臨床筆記：整理自 ACC、AHA、ESC 等國際會議與指南的心臟醫學重點，以及實證衛教，用準確、好讀的繁體中文呈現。">
<meta name="keywords" content="呂侑穎,心臟內科,臨床筆記,心臟醫學,臨床試驗,臨床指南,心血管衛教,cardiology,ACC,AHA,ESC">
<meta name="author" content="呂侑穎醫師">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${BASE_URL}/">
<meta property="og:title" content="台安醫院心臟內科。呂侑穎醫師。臨床筆記 — 心臟醫學．臨床筆記與衛教">
<meta property="og:description" content="整理自 ACC、AHA、ESC 等國際會議與指南的心臟醫學重點，以及實證衛教，用準確、好讀的繁體中文呈現。">
<meta property="og:type" content="website">
<meta property="og:url" content="${BASE_URL}/">
<meta property="og:locale" content="zh_TW">
<meta property="og:site_name" content="台安醫院心臟內科。呂侑穎醫師。臨床筆記">
<meta property="og:image" content="${OG_IMAGE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${OG_IMAGE}">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<script type="application/ld+json">
${JSON.stringify(jsonld)}
</script>
${headLinks('')}
</head>
<body>

${shellHeader('index.html', '')}

<div class="home-hero">
<svg class="ecg" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0,60 L380,60 L420,60 L445,20 L475,100 L505,44 L535,60 L900,60 L935,60 L960,30 L988,92 L1015,60 L1440,60"/></svg>
<div class="hero-grid">
<div class="hero-copy">
<div class="eyebrow reveal d1">心臟內科 · 實證整理</div>
<h1 class="reveal d2">心臟的事，<br>值得<span class="hl">好好說清楚</span>。</h1>
<nav class="quick-entry" aria-labelledby="qe-title">
<h2 class="qe-title" id="qe-title">我想知道…</h2>
<ul class="qe-grid">
<li><a href="blood-pressure.html">血壓</a></li>
<li><a href="cholesterol.html">膽固醇</a></li>
<li><a href="cad.html">心臟不舒服・冠心病</a></li>
<li><a href="glp1.html">瘦瘦針</a></li>
<li><a href="longevity.html">長壽保健</a></li>
<li><a href="clinic.html">門診時間</a></li>
</ul>
<a class="qe-all" href="health.html">看全部衛教主題 →</a>
</nav>
<p class="lead reveal d3">把 ACC、AHA、ESC 等國際會議與最新指南的心臟醫學重點，連同實證衛教，整理成<strong>準確、好讀的繁體中文</strong>——給同行，也給每一位想懂自己心臟的人。</p>
<div class="hero-cta reveal d4">
<a href="health.html" class="btn btn-primary">瀏覽衛教專區 →</a>
<a href="#notes" class="btn btn-ghost">看臨床筆記</a>
</div>
<div class="hero-stats reveal d5">
<div class="s"><b>${articles.length}</b><span>篇文章筆記</span></div>
<div class="s"><b>11</b><span>衛教主題</span></div>
<div class="s"><b>ACC·AHA·ESC</b><span>國際實證來源</span></div>
</div>
</div>
<div class="portrait reveal d3">
<div class="blob"></div>
<div class="frame"><img class="portrait-img" src="img/dr-lu.jpg" alt="呂侑穎醫師 — 心臟內科"></div>
<div class="badge">
<span class="dot"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12h4l2-5 4 10 2-5h6"/></svg></span>
<div><b>呂侑穎 醫師</b><span>Cardiology · 心臟內科</span></div>
</div>
</div>
</div>
</div>

<section class="band">
<div class="wrap">
<div class="about">
<div>
<div class="lbl">關於醫師</div>
<h2>呂侑穎 醫師</h2>
<p>台北台安醫院心臟內科主治醫師。長期把 ACC／AHA／ESC 等國際會議與最新指南的心臟醫學重點，拆解、翻譯、整理成準確又好讀的繁體中文——給同行，也給每一位想懂自己心臟的人。</p>
<p style="margin-top:14px"><a href="about.html" style="color:#ffb3ab;font-weight:600">看完整醫師簡介 →</a></p>
</div>
<div class="principles">
<div class="pr"><span class="n">✓</span><div><b>內科專科</b><span>Internal Medicine</span></div></div>
<div class="pr"><span class="n">✓</span><div><b>心臟內科專科</b><span>Cardiology</span></div></div>
<div class="pr"><span class="n">✓</span><div><b>介入性心臟血管專科</b><span>Interventional Cardiology</span></div></div>
<div class="pr"><span class="n">✓</span><div><b>重症專科</b><span>Critical Care</span></div></div>
</div>
</div>
</div>
</section>

${renderClinicBand(CLINIC)}

<section class="band" id="latest">
<div class="wrap">
<div class="sec-head">
<div><div class="kicker">Latest Updates</div><h2>最新更新文章</h2></div>
<a href="posts.html" class="more">查看全部文章 →</a>
</div>
<div class="cards" style="padding-left:0;padding-right:0">
${latestCards}
</div>
</div>
</section>

${renderFeaturedBand(featured)}

<section class="band">
<div class="wrap">
<div class="sec-head">
<div><div class="kicker">Patient Education</div><h2>心血管衛教專區</h2></div>
<a href="health.html" class="more">查看全部 ${TOPIC_PAGES.size} 個主題 →</a>
</div>
<div class="tilegrid">
<a class="tile" href="cath.html"><img class="tile-illo" src="img/illo/cath.jpg" alt=""><span class="tag exam">檢查介紹</span><h3>心導管檢查</h3><p>適應症、流程、住院幾天、傷口大小、風險與術後照護。</p><span class="go">閱讀 →</span></a>
<a class="tile" href="heart-stent.html"><img class="tile-illo" src="img/illo/stent.jpg" alt=""><span class="tag exam">治療介紹</span><h3>心臟支架</h3><p>為什麼放支架、裸金屬／塗藥／可吸收怎麼選、術後吃藥與照護。</p><span class="go">閱讀 →</span></a>
<a class="tile" href="htn.html"><img class="tile-illo" src="img/illo/htn.jpg" alt=""><span class="tag risk">危險因子</span><h3>高血壓</h3><p>血壓分類、為何是「沉默的殺手」、你能做到的八大生活型態改變。</p><span class="go">閱讀 →</span></a>
<a class="tile" href="chol.html"><img class="tile-illo" src="img/illo/chol.jpg" alt=""><span class="tag risk">危險因子</span><h3>膽固醇</h3><p>LDL／HDL／三酸甘油酯、血脂參考數值，以及如何控制。</p><span class="go">閱讀 →</span></a>
<a class="tile" href="stroke.html"><img class="tile-illo" src="img/illo/stroke.jpg" alt=""><span class="tag disease">疾病</span><h3>中風</h3><p>三種類型、F.A.S.T. 辨識、為何分秒必爭、風險與預防。</p><span class="go">閱讀 →</span></a>
<a class="tile" href="afib.html"><img class="tile-illo" src="img/illo/afib.jpg" alt=""><span class="tag disease">疾病</span><h3>心房顫動</h3><p>中風風險約 5 倍、診斷，以及抗凝／心率／節律三方向治療。</p><span class="go">閱讀 →</span></a>
</div>
</div>
</section>

<section class="band" id="notes">
<div class="wrap">
<div class="sec-head">
<div><div class="kicker">Clinical Notes</div><h2>臨床筆記</h2></div>
<a href="posts.html" class="more">查看全部 ${articles.length} 篇 →</a>
</div>
<div class="cards" style="padding-left:0;padding-right:0">
${cards}
</div>
</div>
</section>

<section class="band">
<div class="wrap">
<div class="about">
<div>
<div class="lbl">關於這個站</div>
<h3>讓世界級的心臟醫學，<br>變成你讀得懂的中文。</h3>
<p>從 late-breaking 臨床試驗、最新指南，到日常的心血管衛教——我把專業的內容拆解、翻譯、整理成有條理又準確的筆記。所有數據都標註來源，不加入額外推論。</p>
</div>
<div class="principles">
<div class="pr"><span class="n">01</span><div><b>有憑有據</b><span>每篇都標明 ACC／AHA／ESC 等來源，數據忠於原文。</span></div></div>
<div class="pr"><span class="n">02</span><div><b>深入淺出</b><span>專業術語首次出現附原文，一般人也讀得懂。</span></div></div>
<div class="pr"><span class="n">03</span><div><b>持續更新</b><span>跟著國際會議與指南，定期整理新內容。</span></div></div>
</div>
</div>
</div>
</section>

<section class="band">
<div class="wrap">
<div class="closing">
<svg viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0,45 L560,45 L590,12 L620,78 L650,45 L820,45 L855,45 L880,20 L910,70 L935,45 L1440,45" fill="none" stroke="#f0a59d" stroke-width="2.5" stroke-linecap="round"/></svg>
<div class="kicker">From bench to bedside, in 中文</div>
<h2>把最新的心臟醫學，帶到你面前。</h2>
<a href="health.html" class="btn btn-primary">開始閱讀 →</a>
</div>
</div>
</section>

${shellFooter('')}

</body>
</html>
`;
}

// ---------------------------------------------------------------------------
// article post
// ---------------------------------------------------------------------------
// 相關文章:以標題+副標的中文雙字組相似度挑 4 篇,同專區的優先(站內連結,給讀者也給搜尋引擎)
function bigrams(t) {
  const s = String(t || '').replace(/[\s\p{P}\p{S}]/gu, '');
  const set = new Set();
  for (let i = 0; i < s.length - 1; i++) set.add(s.slice(i, i + 2));
  return set;
}
function relatedPosts(a, n = 4) {
  const A = bigrams(a.title + a.subtitle);
  const myHubs = new Set(hubsFor(a.slug).map(h => h.slug));
  const myTopics = a.topics || [];
  return ARTICLES.filter(b => b.slug !== a.slug).map(b => {
    const B = bigrams(b.title + b.subtitle);
    let inter = 0; for (const x of A) if (B.has(x)) inter++;
    let score = inter / (A.size + B.size - inter || 1);
    if (hubsFor(b.slug).some(h => myHubs.has(h.slug))) score += 0.1;
    // 同主題加權:主要主題相同 +0.08,其他每個共同主題 +0.03
    const bt = b.topics || [];
    if (myTopics[0] && bt[0] === myTopics[0]) score += 0.08;
    score += 0.03 * bt.filter(t => myTopics.includes(t)).length;
    return { b, score };
  }).filter(x => x.score > 0.04).sort((x, y) => y.score - x.score).slice(0, n).map(x => x.b);
}
function relatedBlock(a) {
  const rel = relatedPosts(a);
  if (!rel.length) return '';
  return `<nav class="related-posts" aria-label="相關文章"><h2>相關文章</h2><ul>
${rel.map(b => `<li><a href="${escAttr(b.slug)}.html">${escHtml(b.title)}</a></li>`).join('\n')}
</ul></nav>`;
}
// E-E-A-T 文章模板(2026-12-03):標題下作者列 + 可見「發布｜最後更新」日期;文末選填三塊
// 更新日:articles.json 的 dateModified 或 updated(舊欄位),都沒有 = 發布日。只在真的改內容時才填。
const isoDate = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) ? String(d) : null;
function postModified(a) {
  const pub = isoDate(a.date);
  const mod = isoDate(a.dateModified) || isoDate(a.updated);
  if (mod && pub && mod < pub) return pub;
  return mod || pub;
}
function postByline(a) {
  const pub = isoDate(a.date);
  const mod = postModified(a);
  return `<div class="article-byline"><span class="byline-author">撰文:<a href="../about.html" rel="author">呂侑穎醫師</a>｜台安醫院心臟內科主治醫師</span>
<span class="article-dates">發布 <time datetime="${pub}">${pub}</time>｜最後更新 <time datetime="${mod}">${mod}</time></span></div>`;
}
// 文末選填區塊:只在 articles.json 有填才顯示,不自動產生醫療內容
//   practice: ["門診實務一點", ...]
//   references: ["純文字或網址", {label, url}, ...]
//   changelog: [{date:'YYYY-MM-DD', note:'改了什麼'}, ...]
function postExtras(a) {
  const out = [];
  if (Array.isArray(a.practice) && a.practice.length) out.push(`<section class="article-extra article-practice"><h2>門診實務(醫師觀點)</h2><ul>
${a.practice.map(p => `<li>${autoLink(escHtml(p))}</li>`).join('\n')}
</ul></section>`);
  if (Array.isArray(a.references) && a.references.length) out.push(`<section class="article-extra article-references"><h2>參考資料</h2><ol>
${a.references.map(r => typeof r === 'string' ? `<li>${autoLink(escHtml(r))}</li>` : `<li>${escHtml(r.label || r.url)}${r.url ? ` <a href="${escAttr(r.url)}" target="_blank" rel="noopener">${escHtml(r.url)}</a>` : ''}</li>`).join('\n')}
</ol></section>`);
  if (Array.isArray(a.changelog) && a.changelog.length) out.push(`<section class="article-extra article-changelog"><h2>更新紀錄</h2><ul>
${a.changelog.map(c => `<li><time datetime="${escAttr(c.date || '')}">${escHtml(c.date || '')}</time> ${escHtml(c.note || '')}</li>`).join('\n')}
</ul></section>`);
  return out.length ? out.join('\n') + '\n' : '';
}
// 承諾檢查(ops/commitments.md):每篇文章都要有發布日,成品頁都要看得到「發布｜最後更新」那一行,否則 build 失敗
function assertPostDates(articles) {
  const bad = [];
  for (const a of articles) {
    if (!isoDate(a.date)) { bad.push(`${a.slug}: articles.json 缺 date`); continue; }
    const p = path.join(ROOT, 'posts', a.slug + '.html');
    const html = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
    if (!/class="article-dates">發布 <time datetime="\d{4}-\d{2}-\d{2}">[^<]+<\/time>｜最後更新 <time datetime="\d{4}-\d{2}-\d{2}">/.test(html)) bad.push(`${a.slug}: 頁面缺可見日期列`);
    if (!html.includes('class="byline-author"')) bad.push(`${a.slug}: 頁面缺作者列`);
  }
  if (bad.length) { console.error('  ✗ assertPostDates:\n    ' + bad.join('\n    ')); process.exit(1); }
  console.log(`  ✓ assertPostDates: ${articles.length} posts 都有作者列+發布/更新日`);
}
// 文章有短影音時,影片(placeArticleVideos)會排在目錄上面 → 標題區放「看這篇的目錄 ↓」讓第一屏就找得到目錄
let VIDEO_ARTICLES = null;
function renderPost(a) {
  if (!VIDEO_ARTICLES) VIDEO_ARTICLES = new Set(loadVideos().filter(v => v.youtube && v.article).map(v => v.article));
  const toc = tocBlock(autoLink(escHtml(a.body)), a.body);
  const hasVideoAbove = VIDEO_ARTICLES.has(`posts/${a.slug}.html`);
  const url = `${BASE_URL}/posts/${a.slug}.html`;
  const ogImg = `${BASE_URL}/img/og/${a.slug}.png`;
  const desc = toDesc(a.subtitle || a.body);
  const metaHtml = (a.meta || []).map(s => `<span>${escHtml(s)}</span>`).join('\n');
  const jsonld = {
    '@context': 'https://schema.org', '@type': 'MedicalWebPage',
    headline: a.title, name: a.title, description: desc, url, inLanguage: 'zh-TW', image: ogImg,
    author: { '@type': 'Person', name: '呂侑穎', jobTitle: '心臟內科醫師', url: `${BASE_URL}/about.html`, sameAs: ['https://www.tahsda.org.tw/doctors/doctorcard.php?doctorid=058', 'https://www.threads.com/@aluminum001'] },
    publisher: { '@type': 'Organization', name: '台安醫院心臟內科。呂侑穎醫師。臨床筆記' },
    dateModified: postModified(a) || undefined, mainEntityOfPage: url,
  };
  if (a.date) jsonld.datePublished = a.date;

  return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escHtml(a.title)} — 呂侑穎醫師</title>
<meta name="description" content="${escAttr(desc)}">
<meta name="author" content="呂侑穎醫師">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${escAttr(a.title)}">
<meta property="og:description" content="${escAttr(desc)}">
<meta property="og:type" content="article">
<meta property="og:url" content="${url}">
<meta property="og:locale" content="zh_TW">
<meta property="og:site_name" content="台安醫院心臟內科。呂侑穎醫師。臨床筆記">
<meta property="og:image" content="${ogImg}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${ogImg}">
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<script type="application/ld+json">
${JSON.stringify(jsonld)}
</script>
${a.faq ? `<script type="application/ld+json">
${JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: a.faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) })}
</script>
` : ''}${headLinks('../')}
</head>
<body>

${shellHeader(null, '../')}

<div class="content-wrap">
<a class="back-link" href="../index.html">&larr; 回到全部文章</a>
<div class="article-head">
<span class="card-tag ${a.tagCls}">${escHtml(a.tagLabel)}</span>
<h1>${escHtml(a.title)}</h1>
${postByline(a)}
${topicChips(a.topics, '../')}
<div class="article-meta">
${metaHtml}
</div>
${toc && hasVideoAbove ? '<a class="toc-jump" href="#toc">看這篇的目錄 ↓</a>\n' : ''}${shareTop(url)}</div>
<div class="content-card">
${toc}${a.hero ? `<img class="article-hero" src="../img/og/${a.slug}.png" alt="${escAttr(a.title)}" loading="eager" fetchpriority="high">\n` : ''}${(a.figures || []).map((f, i) => `<figure class="article-figure"><a href="../img/fig/${escAttr(f.name)}.png" target="_blank" rel="noopener"><img src="../img/fig/${escAttr(f.name)}.png" alt="${escAttr(f.alt)}" width="1080" height="1350" ${i === 0 && !a.hero ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"'}></a>${f.caption ? `<figcaption>${escHtml(f.caption)}</figcaption>` : ''}</figure>\n`).join('')}<div class="article-body">${fmtBody(autoLink(escHtml(a.body)))}</div>
${postExtras(a)}</div>
${shareBar(url)}
${hubsFor(a.slug).map(h => `<div class="hub-banner-wrap">${hubBanner(h, '../')}</div>`).join('\n')}
${relatedBlock(a)}
</div>

${shellFooter('../')}

</body>
</html>
`;
}

// ---------------------------------------------------------------------------
// weekly featured reading — 導讀 page (featured/<slug>.html)
// ---------------------------------------------------------------------------
function renderFeaturedTables(f) {
  if (!Array.isArray(f.tables) || !f.tables.length) return '';
  return f.tables.map(t => {
    const head = (t.headers || []).map(h => `<th>${escHtml(String(h))}</th>`).join('');
    const rows = (t.rows || []).map(r =>
      `<tr>${(r || []).map(c => `<td>${escHtml(String(c))}</td>`).join('')}</tr>`).join('\n');
    const notes = Array.isArray(t.notes) && t.notes.length
      ? `<div class="table-notes">${t.notes.map(n => `<p>${escHtml(String(n))}</p>`).join('')}</div>` : '';
    return `<div class="featured-table">
${t.title ? `<h3 class="table-title">${escHtml(t.title)}</h3>` : ''}
${t.caption ? `<p class="table-caption">${escHtml(t.caption)}</p>` : ''}
<div class="table-wrap"><table class="stage-table">
<thead><tr>${head}</tr></thead>
<tbody>
${rows}
</tbody>
</table></div>
${notes}
</div>`;
  }).join('\n');
}
// 精選導讀若與站內文章/衛教頁同題(同 slug),canonical 指向那一頁,避免兩頁互搶排名
// featured.json 項目可設 "post": "<slug>",直接指向既有文章(不另產 featured/ 導讀頁、不進 sitemap)
function featuredCanonical(f) {
  if (f.post) return `${BASE_URL}/posts/${f.post}.html`;
  if (fs.existsSync(path.join(ROOT, 'posts', f.slug + '.html')) || ARTICLE_SLUGS.has(f.slug)) return `${BASE_URL}/posts/${f.slug}.html`;
  if (fs.existsSync(path.join(ROOT, f.slug + '.html'))) return `${BASE_URL}/${f.slug}.html`;
  return null;
}
// 站內連結:有 canonical 的精選直接連到 canonical 頁(相對路徑,prefix 為頁面到根目錄的前綴)
function featuredHref(f, prefix = '') {
  const c = featuredCanonical(f);
  return c ? prefix + c.slice(BASE_URL.length + 1) : `${prefix}featured/${f.slug}.html`;
}
function renderFeaturedPost(f) {
  const selfUrl = `${BASE_URL}/featured/${f.slug}.html`;
  const canon = featuredCanonical(f) || selfUrl;
  // 同題重複頁:og:url / JSON-LD url 一律寫 canonical,並 noindex,follow(GitHub Pages 無法 301)
  const dup = canon !== selfUrl;
  const url = canon;
  const desc = toDesc(f.lead || f.body);
  const srcLabel = f.sourceLabel || f.source || '原文';
  const ogImg = f.image ? `${BASE_URL}/${f.image}` : OG_IMAGE;
  const ogW = f.image ? (f.imageW || 1200) : 1200;
  const ogH = f.image ? (f.imageH || 630) : 630;
  const jsonld = {
    '@context': 'https://schema.org', '@type': 'MedicalWebPage',
    headline: f.title, name: f.title, description: desc, url, inLanguage: 'zh-TW', image: ogImg,
    author: { '@type': 'Person', name: '呂侑穎', jobTitle: '心臟內科醫師', url: `${BASE_URL}/about.html`, sameAs: ['https://www.tahsda.org.tw/doctors/doctorcard.php?doctorid=058', 'https://www.threads.com/@aluminum001'] },
    publisher: { '@type': 'Organization', name: '台安醫院心臟內科。呂侑穎醫師。臨床筆記' },
    dateModified: f.updated || f.date || undefined, mainEntityOfPage: url,
    citation: f.sourceUrl ? { '@type': 'CreativeWork', name: f.source, url: f.sourceUrl } : undefined,
  };
  if (f.date) jsonld.datePublished = f.date;

  return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escHtml(f.title)} — 每周精選閱讀 — 呂侑穎醫師</title>
<meta name="description" content="${escAttr(desc)}">
<meta name="author" content="呂侑穎醫師">
<meta name="robots" content="${dup ? 'noindex, follow' : 'index, follow'}">
<link rel="canonical" href="${canon}">
<meta property="og:title" content="${escAttr(f.title)}">
<meta property="og:description" content="${escAttr(desc)}">
<meta property="og:type" content="article">
<meta property="og:url" content="${url}">
<meta property="og:locale" content="zh_TW">
<meta property="og:site_name" content="台安醫院心臟內科。呂侑穎醫師。臨床筆記">
<meta property="og:image" content="${ogImg}">
<meta property="og:image:width" content="${ogW}">
<meta property="og:image:height" content="${ogH}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${ogImg}">
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<script type="application/ld+json">
${JSON.stringify(jsonld)}
</script>
${headLinks('../')}
</head>
<body>

${shellHeader(null, '../')}

<div class="content-wrap">
<a class="back-link" href="../featured.html">&larr; 回到每周精選閱讀</a>
<div class="article-head">
<span class="card-tag reading">${escHtml(f.tagLabel || '精選閱讀')}</span>
<h1>${escHtml(f.title)}</h1>
<div class="article-meta">
<span>來源 ${escHtml(srcLabel)}</span>
<span>${escHtml(f.date || '')}</span>
</div>
${shareTop(url)}</div>
${f.image ? `<figure class="article-figure"><img src="../${escAttr(f.image)}" alt="${escAttr(f.title)}" width="${ogW}" height="${ogH}" loading="lazy">${f.imageCaption ? `<figcaption>${escHtml(f.imageCaption)}</figcaption>` : ''}</figure>` : ''}
<div class="content-card">
${tocBlock(escHtml(f.body), f.body)}<div class="article-body">${fmtBody(escHtml(f.body))}</div>
${renderFeaturedTables(f)}
</div>
<div class="source-cta">
<a class="btn btn-primary" href="${escAttr(f.sourceUrl)}" target="_blank" rel="noopener noreferrer">閱讀原文（${escHtml(srcLabel)}）→</a>
<p class="source-note">原文出處：${escHtml(f.source || srcLabel)}。本頁為中文重點導讀，著作權屬原作者所有；完整與最新內容請以原文為準。</p>
</div>
</div>

${shellFooter('../')}

</body>
</html>
`;
}

// ---------------------------------------------------------------------------
// weekly featured reading — archive list (featured.html)
// ---------------------------------------------------------------------------
function renderFeaturedArchive(featured) {
  const cards = featured.map(f => `<a class="card" href="${featuredHref(f)}">
<div class="card-header">
<span class="card-tag reading">${escHtml(f.tagLabel || '精選閱讀')}</span>
<div class="card-title">${escHtml(f.title)}</div>
<div class="card-subtitle">${escHtml(f.lead || '')}</div>
<div class="card-meta"><span>來源 ${escHtml(f.sourceLabel || f.source || '')}</span><span>${escHtml(f.date || '')}</span></div>
</div>
<div class="card-footer"><span class="read-btn">${featuredCanonical(f) ? '讀全文 →' : '讀重點導讀 →'}</span></div>
</a>`).join('\n');

  const jsonld = {
    '@context': 'https://schema.org', '@type': 'CollectionPage',
    name: '每周精選閱讀', url: BASE_URL + '/featured.html', inLanguage: 'zh-TW',
    description: '每周精選一篇值得一讀的心血管好文，附中文重點導讀並連回原文。',
  };

  return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>每周精選閱讀 — 呂侑穎醫師</title>
<meta name="description" content="每周精選一篇值得一讀的心血管好文，附中文重點導讀並連回原文，整理自 AHA／ACC／ESC 等權威來源。">
<meta name="keywords" content="心血管,精選閱讀,衛教,膽固醇,AHA,ACC,ESC,呂侑穎">
<meta name="author" content="呂侑穎醫師">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${BASE_URL}/featured.html">
<meta property="og:title" content="每周精選閱讀 — 台安醫院心臟內科。呂侑穎醫師。臨床筆記">
<meta property="og:description" content="每周精選一篇值得一讀的心血管好文，附中文重點導讀並連回原文。">
<meta property="og:type" content="website">
<meta property="og:url" content="${BASE_URL}/featured.html">
<meta property="og:locale" content="zh_TW">
<meta property="og:site_name" content="台安醫院心臟內科。呂侑穎醫師。臨床筆記">
<meta property="og:image" content="${OG_IMAGE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${OG_IMAGE}">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<script type="application/ld+json">
${JSON.stringify(jsonld)}
</script>
${headLinks('')}
</head>
<body>

${shellHeader(null, '')}

<div class="hero">
<h1>每周精選閱讀</h1>
<p>每周精選一篇值得一讀的心血管好文，附上中文重點導讀，並連回原文出處。</p>
</div>
<div class="article-count">${featured.length} 篇精選</div>

<div class="cards">
${cards}
</div>

${shellFooter('')}

</body>
</html>
`;
}

// ---------------------------------------------------------------------------
// 衛教短影音專區 — videos.html(網站直接播放 + 臉書/Threads/完整衛教連結)
// ---------------------------------------------------------------------------
function videoCard(v, prefix) {
  return `<article class="video-card${v.landscape ? ' wide' : ''}" id="${escAttr(v.slug)}">
${v.youtube
  // YouTube:先只放封面,點了才載入播放器(不拖慢網頁)
  ? `<button class="yt-lite" data-yt="${escAttr(v.youtube)}" aria-label="播放影片:${escAttr(v.title)}"><img src="${prefix}video/${escAttr(v.slug)}.jpg" alt="" width="${v.landscape ? 960 : 540}" height="${v.landscape ? 540 : 960}" loading="lazy"><span class="yt-play"></span></button>`
  : `<video controls playsinline preload="none" poster="${prefix}video/${escAttr(v.slug)}.jpg" width="${v.landscape ? 960 : 540}" height="${v.landscape ? 540 : 960}">
<source src="${prefix}video/${escAttr(v.slug)}.mp4" type="video/mp4">
</video>`}
<div class="video-body">
<h2 class="video-title">${escHtml(v.title)}</h2>
<div class="video-meta"><span>${escHtml(v.date || '')}</span>${v.duration ? `<span>${escHtml(v.duration)}</span>` : ''}</div>
<p class="video-desc">${escHtml(v.desc || '')}</p>
<div class="video-links">
${v.article ? `<a class="vl-article" href="${prefix}${escAttr(v.article)}">${escHtml(v.articleLabel || '完整衛教')} →</a>` : ''}
${v.fb ? `<a class="vl-fb" href="${escAttr(v.fb)}" target="_blank" rel="noopener">臉書</a>` : ''}
${v.threads ? `<a class="vl-threads" href="${escAttr(v.threads)}" target="_blank" rel="noopener">Threads</a>` : ''}
${v.youtube ? `<a class="vl-yt" href="https://www.youtube.com/watch?v=${escAttr(v.youtube)}" target="_blank" rel="noopener">YouTube</a>` : ''}
</div>
</div>
</article>`;
}
const YT_LITE_JS = `<script>
document.querySelectorAll('.yt-lite').forEach(b => b.addEventListener('click', () => {
  const f = document.createElement('iframe');
  f.src = 'https://www.youtube-nocookie.com/embed/' + b.dataset.yt + '?autoplay=1&rel=0';
  f.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share';
  f.allowFullscreen = true; f.title = b.getAttribute('aria-label');
  b.replaceWith(f);
}));
</script>`;

function renderVideosPage(videos) {
  // 橫式長片(landscape)用寬卡片,佔兩欄
  // 長片(寬卡片)排最前面,避免夾在直式卡片中間留下空格
  const ordered = [...videos.filter(v => v.landscape), ...videos.filter(v => !v.landscape)];
  const cards = ordered.map(v => videoCard(v, '')).join('\n');

  const jsonld = {
    '@context': 'https://schema.org', '@type': 'CollectionPage',
    name: '衛教短影音', url: BASE_URL + '/videos.html', inLanguage: 'zh-TW',
    description: '呂侑穎醫師的心臟衛教短影音,一分半鐘看懂一個重點。',
    hasPart: videos.map(v => ({
      '@type': 'VideoObject', name: v.title, description: v.desc,
      thumbnailUrl: `${BASE_URL}/video/${v.slug}.jpg`,
      ...(v.youtube ? { embedUrl: `https://www.youtube.com/embed/${v.youtube}` } : { contentUrl: `${BASE_URL}/video/${v.slug}.mp4` }),
      uploadDate: v.date,
    })),
  };

  return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>衛教短影音 — 呂侑穎醫師</title>
<meta name="description" content="呂侑穎醫師的心臟衛教短影音:一分半鐘看懂脂蛋白(a)、心臟病發作警訊等重點,網站直接播放,也可到臉書、Threads 觀看分享。">
<meta name="keywords" content="衛教影片,短影音,心臟病,脂蛋白(a),心臟病發作,呂侑穎">
<meta name="author" content="呂侑穎醫師">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${BASE_URL}/videos.html">
<meta property="og:title" content="衛教短影音 — 台安醫院心臟內科。呂侑穎醫師。臨床筆記">
<meta property="og:description" content="一分半鐘看懂一個心臟衛教重點。">
<meta property="og:type" content="website">
<meta property="og:url" content="${BASE_URL}/videos.html">
<meta property="og:locale" content="zh_TW">
<meta property="og:site_name" content="台安醫院心臟內科。呂侑穎醫師。臨床筆記">
<meta property="og:image" content="${OG_IMAGE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${OG_IMAGE}">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<script type="application/ld+json">
${JSON.stringify(jsonld)}
</script>
${headLinks('')}
</head>
<body>

${shellHeader('videos.html', '')}

<div class="hero">
<h1>衛教短影音</h1>
<p>一分半鐘看懂一個心臟衛教重點。可以直接在這裡播放,也歡迎到 YouTube、臉書、Threads 訂閱分享。</p>
</div>
<div class="article-count">${videos.length} 支影片</div>

<div class="video-grid">
${cards}
</div>

${shellFooter('')}
${YT_LITE_JS}

</body>
</html>
`;
}

// ---------------------------------------------------------------------------
// 主題專區 — data/hubs.json → <slug>.html(分段整理衛教頁、文章、短影音)
// ---------------------------------------------------------------------------
function hubItem(it, articles) {
  if (it.post) {
    const a = articles.find(x => x.slug === it.post);
    if (!a) throw new Error(`hub: article not found: ${it.post}`);
    return { href: `posts/${a.slug}.html`, tagCls: a.tagCls, tag: a.tagLabel, title: it.title || a.title, desc: it.desc || a.subtitle };
  }
  if (!fs.existsSync(path.join(ROOT, it.page))) throw new Error(`hub: page not found: ${it.page}`);
  return { href: it.page, tagCls: 'prevent', tag: '衛教', title: it.title, desc: it.desc };
}
function renderHubPage(h, articles, videos) {
  const url = `${BASE_URL}/${h.slug}.html`;
  const ogImg = fs.existsSync(path.join(ROOT, 'img', 'og', `${h.slug}.png`)) ? `${BASE_URL}/img/og/${h.slug}.png` : OG_IMAGE;
  const parts = [];
  const sections = h.sections.map((sec, i) => {
    let inner;
    if (sec.videos) {
      const vs = sec.videos.map(sl => videos.find(v => v.slug === sl)).filter(Boolean);
      inner = `<div class="video-grid hub-videos">\n${vs.map(v => videoCard(v, '')).join('\n')}\n</div>`;
      vs.forEach(v => parts.push({ '@type': 'VideoObject', name: v.title, description: v.desc, thumbnailUrl: `${BASE_URL}/video/${v.slug}.jpg`, uploadDate: v.date, ...(v.youtube ? { embedUrl: `https://www.youtube.com/embed/${v.youtube}` } : {}) }));
    } else {
      const items = sec.items.map(it => hubItem(it, articles));
      items.forEach(x => parts.push({ '@type': 'WebPage', name: x.title, url: `${BASE_URL}/${x.href}` }));
      inner = `<div class="cards hub-cards">\n${items.map(x => `<a class="card" href="${escAttr(x.href)}">
<div class="card-header">
<span class="card-tag ${x.tagCls}">${escHtml(x.tag)}</span>
<div class="card-title">${escHtml(x.title)}</div>
<div class="card-subtitle">${escHtml(x.desc || '')}</div>
</div>
<div class="card-footer"><span class="read-btn">閱讀全文 &rarr;</span></div>
</a>`).join('\n')}\n</div>`;
    }
    return `<section class="hub-sec" id="sec-${i + 1}">
<div class="hub-sec-head"><span class="hub-num">${String(i + 1).padStart(2, '0')}</span><div><h2>${escHtml(sec.title)}</h2>${sec.desc ? `<p>${escHtml(sec.desc)}</p>` : ''}</div></div>
${inner}
</section>`;
  });
  const toc = h.sections.map((sec, i) => `<a href="#sec-${i + 1}">${escHtml(sec.title)}</a>`).join('\n');
  const jsonld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: h.title, url, inLanguage: 'zh-TW', description: h.lead, hasPart: parts };
  const title = `${h.seoTitle || h.title} — 呂侑穎醫師`;
  return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escHtml(title)}</title>
<meta name="description" content="${escAttr(h.lead)}">
<meta name="keywords" content="${escAttr(h.keywords || '')}">
<meta name="author" content="呂侑穎醫師">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${escAttr(title)}">
<meta property="og:description" content="${escAttr(h.lead)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:locale" content="zh_TW">
<meta property="og:site_name" content="台安醫院心臟內科。呂侑穎醫師。臨床筆記">
<meta property="og:image" content="${ogImg}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${ogImg}">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<script type="application/ld+json">
${JSON.stringify(jsonld)}
</script>
${headLinks('')}
</head>
<body>

${shellHeader('health.html', '')}

<div class="hero">
<h1>${escHtml(h.title)}</h1>
<p>${escHtml(h.lead)}</p>
</div>
<nav class="hub-toc" aria-label="專區目錄">
${toc}
</nav>

${sections.join('\n\n')}

${shareBar(url)}

${shellFooter('')}
${YT_LITE_JS}

</body>
</html>
`;
}
// 文章/衛教頁嵌入自己的短影音(videos.json 的 article 欄位)+ VideoObject 結構化資料;以註解標記,每次 build 重新產生
function isoDuration(d) {
  const m = String(d || '').match(/^(\d+):(\d{2})$/);
  return m ? `PT${+m[1]}M${+m[2]}S` : undefined;
}
function placeArticleVideos() {
  // embedBelow:舊影片排在同一篇文章新影片的下面(先插入,再被後插入的推下去);沒標的維持 videos.json 順序(排序是穩定的)
  const VIDEOS = [...loadVideos()].sort((a, b) => (b.embedBelow ? 1 : 0) - (a.embedBelow ? 1 : 0));
  let n = 0;
  for (const v of VIDEOS) {
    if (!v.youtube || !v.article) continue;
    const f = v.article;
    if (!fs.existsSync(path.join(ROOT, f))) { console.warn(`  placeArticleVideos: page not found: ${f}`); continue; }
    const prefix = f.includes('/') ? '../' : '';
    const [a, b] = [`<!--vid:${v.slug}-->`, `<!--/vid:${v.slug}-->`];
    let html = read(f);
    const before = html;
    html = html.replace(new RegExp(`\\s*${a}[\\s\\S]*?${b}\\s*`), '\n');
    const ld = {
      '@context': 'https://schema.org', '@type': 'VideoObject', name: v.title, description: v.desc,
      thumbnailUrl: `${BASE_URL}/video/${v.slug}.jpg`, uploadDate: v.date,
      embedUrl: `https://www.youtube.com/embed/${v.youtube}`, duration: isoDuration(v.duration),
    };
    const block = `${a}
<div class="article-video${v.landscape ? ' wide' : ''}">
<button class="yt-lite" data-yt="${escAttr(v.youtube)}" aria-label="播放影片:${escAttr(v.title)}"><img src="${prefix}video/${escAttr(v.slug)}.jpg" alt="${escAttr(v.title)} 影片封面" width="${v.landscape ? 960 : 540}" height="${v.landscape ? 540 : 960}" loading="lazy"><span class="yt-play"></span></button>
<div class="av-text">
<div class="av-kicker">衛教短影音${v.duration ? `・${escHtml(v.duration)}` : ''}</div>
<div class="av-title">${escHtml(v.title)}</div>
<p class="av-desc">${escHtml(v.desc || '')}</p>
<div class="av-links"><a href="https://www.youtube.com/watch?v=${escAttr(v.youtube)}" target="_blank" rel="noopener">在 YouTube 觀看</a><a href="${prefix}videos.html#${escAttr(v.slug)}">更多短影音</a></div>
</div>
</div>
<script type="application/ld+json">
${JSON.stringify(ld)}
</script>
<script>
if(!window.__ytl){window.__ytl=1;document.addEventListener('click',e=>{const b=e.target.closest('.article-video .yt-lite');if(!b)return;const f=document.createElement('iframe');f.src='https://www.youtube-nocookie.com/embed/'+b.dataset.yt+'?autoplay=1&rel=0';f.allow='accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share';f.allowFullscreen=true;f.title=b.getAttribute('aria-label');b.replaceWith(f);});}
</script>
${b}`;
    const anchor = '<div class="content-card">';
    if (!html.includes(anchor)) { console.warn(`  placeArticleVideos: no content-card in ${f}`); continue; }
    html = html.replace(anchor, `${anchor}\n${block}`);
    if (html !== before) { write(f, html); n++; }
  }
  console.log(`  placeArticleVideos: ${n} page(s)`);
}
// 收錄於專區的靜態衛教頁、衛教專區首頁:插入專區連結(以註解標記,每次 build 重新產生)
function placeHubLinks() {
  const mark = (slug) => [`<!--hub:${slug}-->`, `<!--/hub:${slug}-->`];
  let n = 0;
  for (const h of HUBS) {
    const [a, b] = mark(h.slug);
    const pages = new Set();
    h.sections.forEach(sec => (sec.items || []).forEach(it => it.page && pages.add(it.page)));
    pages.add('health.html');
    for (const f of pages) {
      let html = read(f);
      const before = html;
      html = html.replace(new RegExp(`\\s*${a}[\\s\\S]*?${b}\\s*`), '\n\n');
      const block = `${a}\n<div class="hub-banner-wrap">${hubBanner(h, '')}</div>\n${b}`;
      if (f === 'health.html') html = html.replace('<div class="cat-filter"', `${block}\n\n<div class="cat-filter"`);
      else {
        const anchor = html.includes('<div class="share-bar">') ? '<div class="share-bar">' : '<footer>';
        html = html.replace(anchor, `${block}\n\n${anchor}`);
      }
      if (html !== before) { write(f, html); n++; }
    }
  }
  console.log(`  placeHubLinks: ${n} page(s)`);
}

// ---------------------------------------------------------------------------
// 主題頁 — topics/<slug>.html(先列衛教頁,再依日期列文章)+ 主題總覽 topics.html
// ---------------------------------------------------------------------------
function topicPageHead({ title, desc, url, jsonlds, prefix }) {
  return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escHtml(title)}</title>
<meta name="description" content="${escAttr(desc)}">
<meta name="author" content="呂侑穎醫師">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${escAttr(title)}">
<meta property="og:description" content="${escAttr(desc)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:locale" content="zh_TW">
<meta property="og:site_name" content="台安醫院心臟內科。呂侑穎醫師。臨床筆記">
<meta property="og:image" content="${OG_IMAGE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${OG_IMAGE}">
<link rel="icon" href="${prefix}favicon.svg" type="image/svg+xml">
${jsonlds.map(j => `<script type="application/ld+json">\n${JSON.stringify(j)}\n</script>`).join('\n')}
${headLinks(prefix)}
</head>`;
}
function topicPostCard(a, prefix) {
  return `<a class="card" href="${prefix}posts/${a.slug}.html">
<div class="card-header">
<span class="card-tag ${a.tagCls}">${escHtml(a.tagLabel)}</span>
<div class="card-title">${escHtml(a.title)}</div>
<div class="card-subtitle">${escHtml(a.subtitle || '')}</div>
<div class="card-meta">${a.date ? `<span>${escHtml(a.date)}</span>` : ''}</div>
</div>
<div class="card-footer"><span class="read-btn">閱讀全文 &rarr;</span></div>
</a>`;
}
function renderTopicPage(t) {
  const url = `${BASE_URL}/topics/${t.slug}.html`;
  const pages = pagesInTopic(t.slug);
  const posts = postsInTopic(t.slug);
  const hubs = (t.hubs || []).map(s => HUBS.find(h => h.slug === s)).filter(Boolean);
  const title = `${t.name}:衛教與文章整理 — 呂侑穎醫師`;
  const desc = `${t.desc}心臟內科呂侑穎醫師整理 ${pages.length ? pages.length + ' 個衛教主題、' : ''}${posts.length} 篇相關文章。`;
  const breadcrumb = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: '首頁', item: `${BASE_URL}/` },
    { '@type': 'ListItem', position: 2, name: '主題', item: `${BASE_URL}/topics.html` },
    { '@type': 'ListItem', position: 3, name: t.name, item: url },
  ] };
  const coll = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: t.name, url, inLanguage: 'zh-TW', description: t.desc,
    hasPart: [...pages.map(f => ({ '@type': 'MedicalWebPage', name: pageCardInfo(f).title, url: `${BASE_URL}/${f}` })), ...posts.slice(0, 30).map(a => ({ '@type': 'MedicalWebPage', name: a.title, url: `${BASE_URL}/posts/${a.slug}.html` }))] };
  const pageCards = pages.map(f => { const c = pageCardInfo(f); return `<a class="card" href="../${f}">
<div class="card-header">
<span class="card-tag ${escAttr(c.cat)}">${escHtml(c.tag || '衛教')}</span>
<div class="card-title">${escHtml(c.title)}</div>
<div class="card-subtitle">${escHtml(c.desc)}</div>
</div>
<div class="card-footer"><span class="read-btn">閱讀衛教 &rarr;</span></div>
</a>`; }).join('\n');
  const others = TOPICS.filter(x => x.slug !== t.slug).map(x => `<a class="topic-chip" href="${x.slug}.html">${escHtml(x.name)}</a>`).join('');
  return `${topicPageHead({ title, desc, url, jsonlds: [coll, breadcrumb], prefix: '../' })}
<body>

${shellHeader('topics.html', '../')}

<nav class="crumb" aria-label="麵包屑"><a href="../index.html">首頁</a><span class="sep">›</span><a href="../topics.html">主題</a><span class="sep">›</span><span class="cur">${escHtml(t.name)}</span></nav>
<div class="hero">
<h1>${escHtml(t.name)}</h1>
<p>${escHtml(t.desc)}</p>
</div>
${hubs.map(h => `<div class="hub-banner-wrap">${hubBanner(h, '../')}</div>`).join('\n')}
${pages.length ? `<section class="topic-sec">
<h2 class="topic-sec-title">衛教主題<span>${pages.length}</span></h2>
<div class="cards">
${pageCards}
</div>
</section>` : ''}
<section class="topic-sec">
<h2 class="topic-sec-title">相關文章<span>${posts.length}</span></h2>
<div class="cards">
${posts.map(a => topicPostCard(a, '../')).join('\n')}
</div>
</section>
<nav class="topic-others" aria-label="其他主題"><h2>其他主題</h2><div class="topic-chips">${others}</div></nav>

${shellFooter('../')}

</body>
</html>
`;
}
function renderTopicsIndex() {
  const url = `${BASE_URL}/topics.html`;
  const title = '依主題找衛教與文章 — 呂侑穎醫師';
  const desc = '心律不整、血壓、膽固醇、瘦瘦針、冠心病與支架等主題,一次看完呂侑穎醫師的衛教頁與相關文章。';
  const breadcrumb = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: '首頁', item: `${BASE_URL}/` },
    { '@type': 'ListItem', position: 2, name: '主題', item: url },
  ] };
  const coll = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: '依主題瀏覽', url, inLanguage: 'zh-TW', description: desc,
    hasPart: TOPICS.map(t => ({ '@type': 'CollectionPage', name: t.name, url: `${BASE_URL}/topics/${t.slug}.html` })) };
  const cards = TOPICS.map(t => `<a class="card" href="topics/${t.slug}.html">
<div class="card-header">
<div class="card-title">${escHtml(t.name)}</div>
<div class="card-subtitle">${escHtml(t.desc)}</div>
<div class="card-meta"><span>${pagesInTopic(t.slug).length} 個衛教主題</span><span>${postsInTopic(t.slug).length} 篇文章</span></div>
</div>
<div class="card-footer"><span class="read-btn">看這個主題 &rarr;</span></div>
</a>`).join('\n');
  return `${topicPageHead({ title, desc, url, jsonlds: [coll, breadcrumb], prefix: '' })}
<body>

${shellHeader('topics.html', '')}

<nav class="crumb" aria-label="麵包屑"><a href="index.html">首頁</a><span class="sep">›</span><span class="cur">主題</span></nav>
<div class="hero">
<h1>依主題瀏覽</h1>
<p>${escHtml(desc)}</p>
</div>
<div class="cards">
${cards}
</div>

${shellFooter('')}

</body>
</html>
`;
}
// 手寫衛教頁底部:「同主題最新文章」(最多 5 篇,依該頁主要主題;以註解標記,每次 build 重新產生,冪等)
function placeTopicLatest() {
  const [A, B] = ['<!--topic-latest-->', '<!--/topic-latest-->'];
  let n = 0;
  for (const [f, ts] of Object.entries(PAGE_TOPICS)) {
    const p = path.join(ROOT, f);
    if (!fs.existsSync(p)) continue;
    let html = read(f);
    const before = html;
    html = html.replace(new RegExp(`\\s*${A}[\\s\\S]*?${B}\\s*`), '\n\n');
    const t = TOPIC_BY[ts[0]];
    const posts = postsInTopic(t.slug).slice(0, 5);
    if (posts.length) {
      const block = `${A}
<nav class="topic-latest" id="topic-latest" aria-label="同主題最新文章">
<div class="tl-head"><h2>同主題最新文章</h2><a class="topic-chip" href="topics/${t.slug}.html">${escHtml(t.name)}</a></div>
<ul>
${posts.map(a => `<li><a href="posts/${a.slug}.html">${escHtml(a.title)}</a>${a.date ? ` <time datetime="${a.date}">${a.date}</time>` : ''}</li>`).join('\n')}
</ul>
<a class="tl-more" href="topics/${t.slug}.html">看「${escHtml(t.name)}」全部 ${postsInTopic(t.slug).length} 篇文章與衛教 &rarr;</a>
</nav>
${B}`;
      const anchor = ['<!--hub:', '<div class="share-bar">', '<section class="comments-wrap">', '<footer>'].find(x => html.includes(x));
      const i = html.indexOf(anchor);
      html = html.slice(0, i) + block + '\n\n' + html.slice(i);
    }
    if (html !== before) { write(f, html); n++; }
  }
  console.log(`  placeTopicLatest: ${n} page(s)`);
}

// ---------------------------------------------------------------------------
// all clinical notes listing — posts.html
// ---------------------------------------------------------------------------
function renderNotesPage(articles) {
  const cards = articles.map(a => `<a class="card" href="posts/${a.slug}.html" data-topics="${escAttr((a.topics || []).join(' '))}">
<div class="card-header">
<span class="card-tag ${a.tagCls}">${escHtml(a.tagLabel)}</span>
<div class="card-title">${escHtml(a.title)}</div>
<div class="card-subtitle">${escHtml(a.subtitle)}</div>
<div class="card-meta">${(a.meta || []).map(s => `<span>${escHtml(s)}</span>`).join('')}</div>
</div>
<div class="card-footer"><span class="read-btn">閱讀全文 →</span></div>
</a>`).join('\n');

  const jsonld = {
    '@context': 'https://schema.org', '@type': 'CollectionPage',
    name: '全部臨床筆記', url: BASE_URL + '/posts.html', inLanguage: 'zh-TW',
    description: '呂侑穎醫師的心臟醫學臨床筆記全部文章，整理自 ACC、AHA、ESC 等國際會議與最新指南。',
  };

  return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>全部臨床筆記 — 呂侑穎醫師</title>
<meta name="description" content="呂侑穎醫師的心臟醫學臨床筆記全部文章：臨床試驗、臨床指南、會議重點、醫療新知與 Podcast 整理，來源為 ACC、AHA、ESC 等國際會議與最新指南。">
<meta name="keywords" content="臨床筆記,心臟醫學,臨床試驗,臨床指南,會議重點,醫療新知,呂侑穎">
<meta name="author" content="呂侑穎醫師">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${BASE_URL}/posts.html">
<meta property="og:title" content="全部臨床筆記 — 台安醫院心臟內科。呂侑穎醫師。臨床筆記">
<meta property="og:description" content="呂侑穎醫師的心臟醫學臨床筆記全部文章，整理自 ACC、AHA、ESC 等國際會議與最新指南。">
<meta property="og:type" content="website">
<meta property="og:url" content="${BASE_URL}/posts.html">
<meta property="og:locale" content="zh_TW">
<meta property="og:site_name" content="台安醫院心臟內科。呂侑穎醫師。臨床筆記">
<meta property="og:image" content="${OG_IMAGE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${OG_IMAGE}">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<script type="application/ld+json">
${JSON.stringify(jsonld)}
</script>
${headLinks('')}
</head>
<body>

${shellHeader('posts.html', '')}

<div class="hero">
<h1>臨床筆記</h1>
<p>心臟醫學的臨床筆記與實證整理，涵蓋臨床試驗、指南、會議重點與醫療新知，來源為 ACC／AHA／ESC 等國際會議與最新指南。</p>
</div>
<div class="cat-filter topic-filter" role="group" aria-label="主題篩選">
<button class="cat-chip active" data-topic="all" aria-pressed="true">全部</button>
${TOPICS.map(t => `<button class="cat-chip" data-topic="${t.slug}" aria-pressed="false">${escHtml(t.name)}</button>`).join('\n')}
</div>
<div class="article-count">${articles.length} 篇文章</div>
<p class="topic-filter-link" hidden><a href="topics.html">看這個主題的衛教頁與全部文章 &rarr;</a></p>

<div class="cards">
${cards}
</div>

${shellFooter('')}

<script>
(function(){
  var chips=[].slice.call(document.querySelectorAll('.topic-filter .cat-chip'));
  var cards=[].slice.call(document.querySelectorAll('.cards .card'));
  var count=document.querySelector('.article-count');
  var link=document.querySelector('.topic-filter-link');
  function apply(f,push){
    if(!chips.some(function(c){return c.getAttribute('data-topic')===f;}))f='all';
    var shown=0;
    chips.forEach(function(c){var on=c.getAttribute('data-topic')===f;c.classList.toggle('active',on);c.setAttribute('aria-pressed',on?'true':'false');});
    cards.forEach(function(card){var ok=f==='all'||(' '+card.getAttribute('data-topics')+' ').indexOf(' '+f+' ')!==-1;card.classList.toggle('is-hidden',!ok);if(ok)shown++;});
    if(count)count.textContent=shown+' 篇文章';
    if(link){link.hidden=f==='all';link.firstChild.href='topics/'+f+'.html';}
    if(push&&history.replaceState){var u=new URL(location.href);if(f==='all')u.searchParams.delete('topic');else u.searchParams.set('topic',f);history.replaceState(null,'',u);}
  }
  chips.forEach(function(c){c.addEventListener('click',function(){apply(c.getAttribute('data-topic'),true);});});
  var q=new URLSearchParams(location.search).get('topic');
  if(q)apply(q,false);
})();
</script>

</body>
</html>
`;
}

// ---------------------------------------------------------------------------
// clinic schedule (門診時刻表) — clinic.html
// ---------------------------------------------------------------------------
const fmtMD = iso => { const [, m, d] = iso.split('-'); return `${+m}/${+d}`; };

function renderClinicGrid(c) {
  const days = ['週一', '週二', '週三', '週四', '週五', '週六', '週日'];
  const periods = [['上午', c.amTime], ['下午', c.pmTime]];
  const find = (day, period) => c.sessions.find(s => s.day === day && s.period === period);
  const head = `<tr><th>時段</th>${days.map(d => `<th>${d}</th>`).join('')}</tr>`;
  const rows = periods.map(([p, t]) => {
    const cells = days.map(d => {
      const s = find(d, p);
      if (!s) return '<td class="off">—</td>';
      const alt = s.note ? ' alt' : '';
      const note = s.note ? `<small>${escHtml(s.note)}</small>` : '';
      return `<td class="on${alt}"><span class="dot"></span>看診${note}</td>`;
    }).join('');
    return `<tr><th>${p}<small>${escHtml(t)}</small></th>${cells}</tr>`;
  }).join('\n');
  return `<div class="sched-scroll"><table class="sched-table"><thead>${head}</thead><tbody>${rows}</tbody></table></div>`;
}

function renderClinic(c) {
  const url = `${BASE_URL}/clinic.html`;
  const desc = `${c.hospital}${c.dept}${c.doctor.replace(/\s/g, '')}門診時刻表：週一、三、四下午 ${c.pmTime}，週二上午 ${c.amTime}（2026 年 8 月起新增），週日上午 ${c.amTime}（2026 年 10 月起改為隔週，看診日期見下方）。實際門診請以醫院官方掛號系統公告為準。`;
  const sessionBoxes = c.sessions.map(s =>
    `<div class="session-box"><div class="d">${escHtml(s.day)}<span> ${escHtml(s.period)}診</span></div><div class="t">${escHtml(s.time)}</div>${s.note ? `<div class="p">${escHtml(s.note)}看診</div>` : ''}</div>`).join('\n');
  const datePills = c.sundayDates.map(d => `<span class="date-pill">${fmtMD(d)}（日）</span>`).join('\n');

  const jsonld = {
    '@context': 'https://schema.org', '@type': 'MedicalWebPage',
    name: `${c.doctor.replace(/\s/g, '')}門診時刻表`, description: desc, url, inLanguage: 'zh-TW', image: OG_IMAGE,
    mainEntityOfPage: url,
    about: {
      '@type': 'Physician', name: c.doctor.replace(/\s*醫師$/, ''), medicalSpecialty: 'Cardiovascular',
      worksFor: { '@type': 'Hospital', name: c.hospital },
    },
    publisher: { '@type': 'Organization', name: '台安醫院心臟內科。呂侑穎醫師。臨床筆記' },
  };

  return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>門診時刻表 — ${escHtml(c.hospital)}${escHtml(c.dept)} ${escHtml(c.doctor)}</title>
<meta name="description" content="${escAttr(desc)}">
<meta name="keywords" content="呂侑穎,門診時刻表,門診時間,台北台安醫院,心臟內科,看診時間,掛號">
<meta name="author" content="呂侑穎醫師">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${url}">
<meta property="og:title" content="門診時刻表 — ${escAttr(c.hospital)}${escAttr(c.dept)} ${escAttr(c.doctor)}">
<meta property="og:description" content="${escAttr(desc)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:locale" content="zh_TW">
<meta property="og:site_name" content="台安醫院心臟內科。呂侑穎醫師。臨床筆記">
<meta property="og:image" content="${OG_IMAGE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${OG_IMAGE}">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<script type="application/ld+json">
${JSON.stringify(jsonld)}
</script>
${headLinks('')}
</head>
<body>

${shellHeader('clinic.html', '')}

<div class="hero">
<h1>門診時刻表</h1>
<p>${escHtml(c.hospital)} · ${escHtml(c.dept)} · ${escHtml(c.doctor)}</p>
<div class="hero-cta" style="justify-content:center;margin-top:20px">
<a href="https://www.tahsda.org.tw/Register/add_dr.php?doc=058" target="_blank" rel="noopener" class="btn btn-primary">前往台安醫院線上掛號 →</a>
</div>
</div>

<div class="clinic-wrap">

<div class="session-grid">
${sessionBoxes}
</div>

<div class="clinic-card">
<div class="ch">每週門診表</div>
<div class="cb">
${renderClinicGrid(c)}
<div class="clinic-legend">
<span><i style="background:var(--accent)"></i>固定每週看診</span>
<span><i style="background:var(--teal)"></i>週日上午隔週（10 月起）／週二上午 8 月起新增</span>
<span><i style="background:var(--line)"></i>無門診</span>
</div>
</div>
</div>

<div class="clinic-card">
<div class="ch">隔週週日門診日期（${escHtml(c.sundayPeriodLabel)}）</div>
<div class="cb">
<div class="date-pills">
${datePills}
</div>
</div>
</div>

<div class="clinic-note">
<strong>新增門診：</strong>自 <strong>2026 年 8 月</strong>起，新增 <strong>週二上午（09:00–12:00）</strong>門診。<br>
<strong>掛號提醒：</strong>實際門診時間、診號與停診／代診資訊，請以<strong>台北台安醫院官方網站與<a href="https://www.tahsda.org.tw/Register/add_dr.php?doc=058" target="_blank" rel="noopener" style="color:var(--accent);font-weight:700">線上掛號系統</a>公告為準</strong>。隔週週日門診日期可能因假期或醫院安排調整，前往就診前請先確認。本表僅供參考，不構成預約掛號。
</div>

</div>

${shellFooter('')}

</body>
</html>
`;
}

function renderClinicBand(c) {
  const pills = c.sessions.map(s =>
    `<span class="pill">${escHtml(s.day)}${escHtml(s.period)} <b>${escHtml(s.time)}</b>${s.note ? `（${escHtml(s.note)}）` : ''}</span>`).join('');
  return `<section class="band">
<div class="wrap">
<div class="sec-head">
<div><div class="kicker">Clinic Hours</div><h2>門診時刻表</h2></div>
<a href="clinic.html" class="more">完整門診資訊 →</a>
</div>
<a class="clinic-home" href="clinic.html">
<h3>${escHtml(c.hospital)} · ${escHtml(c.dept)}</h3>
<p>${escHtml(c.doctor)}</p>
<div class="sessions">${pills}</div>
<span class="read-btn">查看完整門診時刻表 →</span>
</a>
</div>
</section>`;
}

// ---------------------------------------------------------------------------
// apply shared shell to a hand-written root page (swap style/header/footer)
// ---------------------------------------------------------------------------
function applyShell(file, active) {
  let html = read(file);
  const before = html;
  html = html.replace(/<style>[\s\S]*?<\/style>/, headLinks(''));
  html = html.replace(/<header>[\s\S]*?<\/header>/, shellHeader(active, ''));
  html = html.replace(/<footer>[\s\S]*?<\/footer>/, shellFooter(''));
  if (html !== before) write(file, html);
  return html !== before;
}

// ---------------------------------------------------------------------------
// place a topic illustration at the top of each 衛教 page hero (idempotent)
// ---------------------------------------------------------------------------
const TOPIC_ILLO = {
  'cath.html': ['cath', '心導管檢查'], 'cath-aftercare.html': ['cath', '心導管術後照護'], 'cad.html': ['cad', '冠狀動脈疾病'], 'hf.html': ['hf', '心臟衰竭'],
  'htn.html': ['htn', '高血壓'], 'chol.html': ['chol', '膽固醇'], 'stroke.html': ['stroke', '中風'],
  'afib.html': ['afib', '心房顫動'], 'mi.html': ['mi', '心臟病發作'], 'dm.html': ['dm', '糖尿病'],
  'pad.html': ['pad', '周邊動脈疾病'], 'le8.html': ['le8', '心血管保健八要素'],
  'ckd.html': ['ckd', '慢性腎臟病'], 'stent.html': ['stent', '可吸收支架'],
  'liver-statin.html': ['chol', '肝指數與降膽固醇藥'],
  'apple-watch-afib.html': ['afib', 'Apple Watch 測心房顫動'],
  'bp-diagnosis.html': ['htn', '量血壓高就是高血壓嗎'],
  'adult-vaccines.html': ['le8', '成人疫苗與護心'],
  'heart-lifestyle.html': ['le8', '護心從生活開始'],
  'ldl-cumulative-exposure.html': ['chol', '膽固醇是累積出來的'],
};
function placeIllos() {
  let n = 0;
  for (const [file, [key, label]] of Object.entries(TOPIC_ILLO)) {
    const html = read(file);
    if (html.includes('class="topic-illo"')) continue;
    const out = html.replace('<div class="hero">', `<div class="hero">\n<img class="topic-illo" src="img/illo/${key}.jpg" alt="${label}插畫" width="168" height="168">`);
    if (out !== html) { write(file, out); n++; }
  }
  console.log(`  placeIllos: ${n} page(s)`);
}
// add a thumbnail illustration to each 衛教 card on health.html (idempotent)
function placeHubIllos() {
  const file = 'health.html';
  let html = read(file);
  if (html.includes('class="card-illo"')) { console.log('  placeHubIllos: already present'); return; }
  html = html.replace(/<a class="card" href="([a-z0-9]+)\.html">\s*\n<div class="card-header">/g,
    (m, key) => `<a class="card" href="${key}.html">\n<img class="card-illo" src="img/illo/${key}.jpg" alt="">\n<div class="card-header">`);
  write(file, html);
  console.log('  placeHubIllos: health.html updated');
}
// social share bar (LINE / Facebook / X) — injected before <footer> on article pages (idempotent)
// 長者閱讀改版(三):LINE 按鈕寫「分享到 LINE」(綠底白字,對比 ≥4.5);文章/精選頁標題區另放一顆(shareTop)。
// 都用 canonical 網址、純連結,不載入 LINE 的 script;rel=noopener noreferrer。
const lineShareHref = url => `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url)}`;
const lineShareA = (url, cls) => `<a class="share-btn line${cls ? ' ' + cls : ''}" href="${lineShareHref(url)}" target="_blank" rel="noopener noreferrer" aria-label="分享這篇到 LINE(另開新視窗)">分享到 LINE</a>`;
const shareTop = url => `<div class="share-top">${lineShareA(url, 'line-top')}</div>\n`;
function shareBar(url) {
  const u = encodeURIComponent(url);
  return `<div class="share-bar">
<span class="share-label">分享這篇：</span>
${lineShareA(url)}
<a class="share-btn fb" href="https://www.facebook.com/sharer/sharer.php?u=${u}" target="_blank" rel="noopener" aria-label="分享到 Facebook">Facebook</a>
<a class="share-btn x" href="https://twitter.com/intent/tweet?url=${u}" target="_blank" rel="noopener" aria-label="分享到 X">X</a>
</div>`;
}
function placeShare() {
  const files = [...TOPIC_PAGES];
  for (const d of ['posts', 'featured']) {
    const dir = path.join(ROOT, d);
    if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) if (f.endsWith('.html')) files.push(`${d}/${f}`);
  }
  let n = 0;
  for (const f of files) {
    const p = path.join(ROOT, f);
    if (!fs.existsSync(p)) continue;
    let html = fs.readFileSync(p, 'utf8');
    const m = html.match(/<link rel="canonical" href="([^"]+)">/);
    if (html.includes('class="share-bar"')) {
      // 已有分享列(手寫頁存在原始檔裡):換成最新版按鈕(冪等)
      const nu = html.replace(/<div class="share-bar">[\s\S]*?<\/div>/, mm => {
        if (m) return shareBar(m[1]);
        const um = mm.match(/lineit\/share\?url=([^"&]+)/);
        let u = null; try { u = um && decodeURIComponent(um[1]); } catch (e) { u = null; }
        return u ? shareBar(u) : mm;
      });
      if (nu !== html) { fs.writeFileSync(p, nu); n++; }
      continue;
    }
    if (!m) continue;
    const i = html.indexOf('<footer>');
    if (i < 0) continue;
    html = html.slice(0, i) + shareBar(m[1]) + '\n\n' + html.slice(i);
    fs.writeFileSync(p, html);
    n++;
  }
  console.log(`  placeShare: ${n} page(s)`);
}

// 留言區（Cusdis）— 注入衛教頁與文章底部（先審後顯示為 Cusdis 預設；idempotent）
const CUSDIS_HOST = 'https://cusdis.com';
const CUSDIS_APP_ID = '0587d292-27ab-4082-bc76-15c0cd50293d';
function placeComments() {
  if (!CUSDIS_APP_ID) return;
  const files = [...TOPIC_PAGES];
  for (const d of ['posts', 'featured']) {
    const dir = path.join(ROOT, d);
    if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) if (f.endsWith('.html')) files.push(`${d}/${f}`);
  }
  let n = 0;
  for (const f of files) {
    const p = path.join(ROOT, f);
    if (!fs.existsSync(p)) continue;
    let html = fs.readFileSync(p, 'utf8');
    if (html.includes('id="cusdis_thread"')) continue;
    const cm = html.match(/<link rel="canonical" href="([^"]+)">/);
    if (!cm) continue;
    const url = cm[1];
    const tm = html.match(/<title>([^<]*)<\/title>/);
    const title = (tm ? tm[1] : '').split(' — ')[0].trim();
    const block = `<section class="comments-wrap">
<h2 class="comments-title">留言與回饋</h2>
<p class="comments-note">歡迎在下方留下你的想法或問題，留言經審核後才會公開顯示。<strong>提醒：本區不提供個別診療，個人病情請就醫或掛號諮詢。</strong></p>
<div id="cusdis_thread" data-host="${CUSDIS_HOST}" data-app-id="${CUSDIS_APP_ID}" data-page-id="${url}" data-page-url="${url}" data-page-title="${escAttr(title)}"></div>
<script async defer src="${CUSDIS_HOST}/js/cusdis.es.js"></script>
</section>`;
    const i = html.indexOf('<footer>');
    if (i < 0) continue;
    html = html.slice(0, i) + block + '\n\n' + html.slice(i);
    fs.writeFileSync(p, html);
    n++;
  }
  console.log(`  placeComments: ${n} page(s)`);
}
// inject Google Analytics (gtag.js) before </head> on every page (idempotent)
function placeAnalytics() {
  const tag = `<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script>
<script>
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA_ID}');
</script>
`;
  const dirs = ['.', 'posts', 'featured', 'topics'];
  let n = 0;
  for (const d of dirs) {
    const dir = path.join(ROOT, d);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith('.html')) continue;
      const p = path.join(dir, f);
      let html = fs.readFileSync(p, 'utf8');
      if (html.includes(GA_ID) || !html.includes('</head>')) continue;
      html = html.replace('</head>', tag + '</head>');
      fs.writeFileSync(p, html); n++;
    }
  }
  console.log(`  placeAnalytics: ${n} page(s)`);
}
// 每頁專屬社群分享圖：把 og:image / twitter:image 指到 img/og/<name>.png（若已產生）
// 在衛教頁 hero 顯示「最後更新」一行（數值取自該頁 JSON-LD 的 dateModified；idempotent）
function placeUpdatedDate() {
  let n = 0;
  for (const f of TOPIC_PAGES) {
    const p = path.join(ROOT, f);
    if (!fs.existsSync(p)) continue;
    let html = fs.readFileSync(p, 'utf8');
    const m = html.match(/"dateModified"\s*:\s*"(\d{4})-(\d{2})-\d{2}"/);
    if (!m) continue;
    const label = `最後更新：${m[1]} 年 ${parseInt(m[2], 10)} 月`;
    const before = html;
    if (html.includes('class="page-updated"')) {
      html = html.replace(/(<p class="page-updated">)[^<]*(<\/p>)/, `$1${label}$2`);
    } else {
      // 注入在 hero 內、第一個 <h1>…<p>…</p> 之後、hero 的 </div> 之前
      html = html.replace(/(<div class="hero">[\s\S]*?<\/p>)(\s*<\/div>)/,
        `$1\n<p class="page-updated">${label}</p>$2`);
    }
    if (html !== before) { fs.writeFileSync(p, html); n++; }
  }
  console.log(`  placeUpdatedDate: ${n} page(s)`);
}

function placeOgImages() {
  let n = 0;
  for (const [file, name] of Object.entries(OG_MAP)) {
    const p = path.join(ROOT, file);
    if (!fs.existsSync(p)) continue;
    if (!fs.existsSync(path.join(ROOT, 'img', 'og', `${name}.png`))) continue;
    let html = fs.readFileSync(p, 'utf8');
    const url = `${BASE_URL}/img/og/${name}.png`;
    const before = html;
    html = html.replace(/(<meta property="og:image" content=")[^"]*(">)/, `$1${url}$2`);
    html = html.replace(/(<meta name="twitter:image" content=")[^"]*(">)/, `$1${url}$2`);
    if (html !== before) { fs.writeFileSync(p, html); n++; }
  }
  console.log(`  placeOgImages: ${n} page(s)`);
}

// ---------------------------------------------------------------------------
// 速度與無障礙收尾(建置最後一步,冪等;對全站 HTML,含手寫頁):
//   1. 舊版阻塞式 Google Fonts <link> → FONT_LINKS(非阻塞)
//   2. 舊版漢堡選單 checkbox(aria-hidden 卻可聚焦)→ 有 aria-label 的版本;頁尾 h5 → h2
//   3. <main id="main"> landmark:包住 </header> 到 <footer> 之間
//   4. 圖片:呼叫 scripts/optimize-images.py 產 WebP(原檔保留),<img> 改指向 WebP,
//      補 width/height、decoding=async、首屏以外 loading=lazy
// ---------------------------------------------------------------------------
const IMG_VARIANT_W = { 'tile-illo': 168, 'topic-illo': 336, 'card-illo': 336, 'vthumb': 270, 'portrait-img': 720 };
const IMG_EAGER = new Set(['topic-illo', 'article-hero', 'portrait-img']);
function allHtmlFiles() {
  const out = [];
  for (const dir of ['', 'posts', 'featured', 'topics']) {
    const abs = path.join(ROOT, dir);
    if (!fs.existsSync(abs)) continue;
    for (const f of fs.readdirSync(abs)) {
      if (f.endsWith('.html') && !/^google[0-9a-f]+\.html$/.test(f)) out.push(dir ? `${dir}/${f}` : f);
    }
  }
  return out;
}
// 只處理 <script> 以外的片段(避免改到 JS 樣板字串裡的 <img>)
function mapOutsideScripts(html, fn) {
  return html.split(/(<script\b[\s\S]*?<\/script>)/).map((seg, i) => (i % 2 ? seg : fn(seg))).join('');
}
const attrOf = (tag, name) => { const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`)); return m ? m[1] : null; };
// <img src> → { orig: 原圖 repo 路徑, w: 變體寬, prefix/srcDir: 換回相對路徑用 }
function imgInfo(file, tag) {
  const src = attrOf(tag, 'src');
  if (!src || /^(https?:|data:|\/\/)/.test(src)) return null;
  const cls = (attrOf(tag, 'class') || '').split(/\s+/);
  const w = cls.map(c => IMG_VARIANT_W[c]).find(Boolean) || null;
  const rel = path.posix.normalize(path.posix.join(path.posix.dirname(file), src));
  let orig = null;
  if (/\.(jpe?g|png)$/i.test(rel)) orig = rel;
  else if (/\.webp$/i.test(rel)) { // 之前 build 已換成 WebP 的手寫頁:找回原圖
    const base = rel.replace(/(-\d+w)?\.webp$/i, '');
    orig = ['.jpg', '.jpeg', '.png'].map(e => base + e).find(p => fs.existsSync(path.join(ROOT, p))) || null;
  }
  if (!orig) return null;
  return { src, orig, w, cls };
}
function placePerf() {
  const files = allHtmlFiles();
  const OLD_FONT = /<link href="https:\/\/fonts\.googleapis\.com\/css2[^"]*" rel="stylesheet">/g;
  const FONT_BLOCK = /<link rel="preload" as="style" href="https:\/\/fonts\.googleapis\.com\/css2[^"]*">\n<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2[^"]*" media="print" onload="this\.media='all'">\n<noscript><link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2[^"]*"><\/noscript>/g;
  let subsetPages = 0;
  // 1) 收集所有 <img> 要的 WebP 變體,一次交給 Python
  const jobs = [];
  const htmlCache = {};
  for (const f of files) {
    const html = read(f);
    htmlCache[f] = html;
    mapOutsideScripts(html, seg => { (seg.match(/<img\b[^>]*>/g) || []).forEach(tag => { const i = imgInfo(f, tag); if (i) jobs.push({ src: i.orig, w: i.w }); }); return seg; });
  }
  let dims = {};
  const script = path.join(ROOT, 'scripts', 'optimize-images.py');
  const jobFile = path.join(require('os').tmpdir(), `luknow-img-jobs-${process.pid}.json`);
  fs.writeFileSync(jobFile, JSON.stringify(jobs));
  const py = require('child_process').spawnSync('python3', [script, '--list', jobFile], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  fs.unlinkSync(jobFile);
  if (py.status === 0) { try { dims = JSON.parse(py.stdout); } catch (e) { /* ignore */ } process.stderr.write(py.stderr || ''); }
  else console.log('  placePerf: optimize-images.py 無法執行(沒有 python3/Pillow?),只改用已存在的 WebP');
  const webpFor = (orig, w) => { const p = orig.replace(/\.(jpe?g|png)$/i, w ? `-${w}w.webp` : '.webp'); return fs.existsSync(path.join(ROOT, p)) ? p : null; };
  // 2) 逐頁改寫
  let n = 0, swapped = 0;
  for (const f of files) {
    let html = htmlCache[f];
    const before = html;
    {
      const fUrl = pageFontUrl(f, html);
      if (fUrl !== FONT_CSS_URL) subsetPages++;
      html = html.replace(OLD_FONT, fontLinks(fUrl)).replace(FONT_BLOCK, fontLinks(fUrl));
    }
    html = html.replace('<input type="checkbox" id="nav-check" class="nav-check" aria-hidden="true">', '<input type="checkbox" id="nav-check" class="nav-check" aria-label="選單" aria-controls="topnav">');
    html = html.replace('<label for="nav-check" class="nav-burger" aria-label="開關選單">', '<label for="nav-check" class="nav-burger">');
    html = html.replace(/(<footer>[\s\S]*?<\/footer>)/, m => m.replace(/<h5>([^<]*)<\/h5>/g, '<h2>$1</h2>'));
    // Cusdis 留言 iframe 沒有 title(無障礙 frame-title):出現時補上
    if (html.includes('id="cusdis_thread"') && !html.includes('id="cusdis-frame-title"')) {
      html = html.replace(/(<div id="cusdis_thread"[^>]*><\/div>)/, `$1\n<script id="cusdis-frame-title">(function(){var t=document.getElementById('cusdis_thread');if(!t||!window.MutationObserver)return;new MutationObserver(function(m,o){var f=t.querySelector('iframe');if(f){f.title='留言區';o.disconnect();}}).observe(t,{childList:true,subtree:true});})();</script>`);
    }
    // <main> landmark(先拿掉舊的再放,確保永遠包住 header 與 footer 之間)
    html = html.replace(/<main id="main">\n?/g, '').replace(/<\/main>\n?/g, '');
    const hEnd = html.indexOf('</header>');
    const fStart = html.lastIndexOf('<footer>');
    if (hEnd !== -1 && fStart > hEnd) {
      const a = hEnd + '</header>'.length;
      html = html.slice(0, a) + '\n<main id="main">' + html.slice(a, fStart) + '</main>\n' + html.slice(fStart);
    }
    html = mapOutsideScripts(html, seg => seg.replace(/<img\b[^>]*>/g, tag => {
      const i = imgInfo(f, tag);
      if (!i) return tag;
      let t = tag;
      const webp = webpFor(i.orig, i.w);
      const target = webp || i.orig;
      const newSrc = path.posix.relative(path.posix.dirname(f) || '.', target);
      if (newSrc !== i.src) { t = t.replace(` src="${i.src}"`, ` src="${newSrc}"`); if (webp) swapped++; }
      const d = dims[i.orig];
      if (d && !/\swidth=/.test(t) && !/\sheight=/.test(t)) t = t.replace(/^<img\b/, `<img width="${d[0]}" height="${d[1]}"`);
      if (!/\sdecoding=/.test(t)) t = t.replace(/\s*\/?>$/, ' decoding="async">');
      if (!/\sloading=/.test(t) && !i.cls.some(c => IMG_EAGER.has(c))) t = t.replace(/\s*\/?>$/, ' loading="lazy">');
      return t;
    }));
    if (html !== before) { write(f, html); n++; }
  }
  console.log(`  placePerf: ${n} page(s) updated, ${swapped} <img> → WebP, ${subsetPages}/${files.length} 頁用字型子集`);
}

// ---------------------------------------------------------------------------
// 長者閱讀改版(二) 2026-12-31:全站字級按鈕、回到最上面按鈕(冪等;含手寫頁)
//   <head>:極小的 inline script,在畫面畫出來前就套用記住的字級(避免閃一下);沒 JS 時什麼都不做
//   </header> 後:「字體大小 標準/大/特大」列(沒 JS 時用 CSS 隱藏)
//   </body> 前:「回到最上面」按鈕 + 行為 script
//   字級:html.fs-l / html.fs-xl 把根字級調成 116.7% / 133.3%(站上字級幾乎都用 rem,一起放大)
// ---------------------------------------------------------------------------
const FS_KEY = 'luknowFontSize';
const FS_HEAD = `<script id="fs-init">(function(){var h=document.documentElement;h.className+=' js-fs';try{var v=localStorage.getItem('${FS_KEY}');if(v==='l'||v==='xl')h.className+=' fs-'+v}catch(e){}})();</script>`;
const FS_BAR = `<!--elder-ui--><div class="fs-row"><div class="fs-bar" role="group" aria-label="字體大小"><span class="fs-lbl" aria-hidden="true">字體大小</span><button type="button" class="fs-btn fs-m" data-fs="m" aria-pressed="true">標準</button><button type="button" class="fs-btn fs-l" data-fs="l" aria-pressed="false">大</button><button type="button" class="fs-btn fs-xl" data-fs="xl" aria-pressed="false">特大</button></div></div><!--/elder-ui-->`;
const ELDER_JS = `(function(){var d=document,h=d.documentElement,w=window,K='${FS_KEY}';
function menuOpen(){var c=d.getElementById('nav-check'),g=d.querySelector('.nav-burger');return !!(c&&c.checked&&g&&w.getComputedStyle&&getComputedStyle(g).display!=='none')}
function hd(){var e=d.querySelector('header');return e?Math.round(e.getBoundingClientRect().height):0}
function hdr(){if(menuOpen())return;if(h.style.setProperty)h.style.setProperty('--hdr',hd()+'px')}
function apply(v){if(v!=='l'&&v!=='xl')v='m';h.className=h.className.replace(/(^|\\s)fs-(l|xl)(?=\\s|$)/g,'')+(v==='m'?'':' fs-'+v);var b=d.querySelectorAll('.fs-btn');for(var i=0;i<b.length;i++)b[i].setAttribute('aria-pressed',b[i].getAttribute('data-fs')===v?'true':'false');hdr();tbl()}
function tbl(){var t=d.querySelectorAll('.stage-table');for(var i=0;i<t.length;i++){if(t[i].scrollWidth>t[i].clientWidth+1)t[i].setAttribute('tabindex','0');else if(t[i].getAttribute('tabindex')==='0')t[i].removeAttribute('tabindex')}}
var cur='m';try{cur=localStorage.getItem(K)||'m'}catch(e){}
apply(cur);
var bs=d.querySelectorAll('.fs-btn');for(var i=0;i<bs.length;i++)bs[i].addEventListener('click',function(){var v=this.getAttribute('data-fs');apply(v);try{localStorage.setItem(K,v)}catch(e){}});
w.addEventListener('resize',function(){hdr();tbl()});w.addEventListener('load',function(){hdr();tbl()});var nc=d.getElementById('nav-check');if(nc)nc.addEventListener('change',hdr);
function foc(el){try{el.focus({preventScroll:true})}catch(e){try{el.focus()}catch(x){}}}
function opn(g){var r=false;for(var p=g;p&&p!==d.body;p=p.parentNode)if(p.tagName==='DETAILS'&&!p.open){p.open=true;r=true}return r}
function go(id,push,focus){var g=d.getElementById(id);if(!g)return false;opn(g);var c=d.getElementById('nav-check');if(c&&c.checked){c.checked=false;hdr()}
if(push&&w.history&&history.pushState&&location.hash!=='#'+id)history.pushState(null,'','#'+id);
if(focus){if(!g.hasAttribute('tabindex'))g.setAttribute('tabindex','-1');foc(g)}
w.scrollTo(0,Math.max(0,g.getBoundingClientRect().top+(w.pageYOffset||h.scrollTop||0)-hd()-16));return true}
var ls=d.querySelectorAll('.toc a,.toc-jump');for(var j=0;j<ls.length;j++)ls[j].addEventListener('click',function(e){if(e.defaultPrevented||e.button>0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;var id=(this.getAttribute('href')||'').slice(1);if(id&&go(id,true,true))e.preventDefault()});
function fix(){var hs=location.hash.slice(1);try{hs=decodeURIComponent(hs)}catch(e){}var g0=hs&&d.getElementById(hs);if(g0&&opn(g0)){go(hs,false,false);return}var m=/^#(sec-\\d+|toc|refs(-\\d+)?)$/.exec(location.hash);if(!m)return;var g=d.getElementById(m[1]);if(!g)return;var t=g.getBoundingClientRect().top;if(t<hd()||t>(w.innerHeight||600)/2)go(m[1],false,false)}
w.addEventListener('load',function(){if((w.pageYOffset||0)<5||location.hash)setTimeout(fix,0)});w.addEventListener('hashchange',fix);
var pr=null;function bp(){if(pr)return;pr=[];var r=d.querySelectorAll('details.refs');for(var i=0;i<r.length;i++)if(!r[i].open){r[i].open=true;pr.push(r[i])}}function ap(){if(!pr)return;for(var i=0;i<pr.length;i++)pr[i].open=false;pr=null}
w.addEventListener('beforeprint',bp);w.addEventListener('afterprint',ap);if(w.matchMedia){var mq=w.matchMedia('print'),mf=function(e){if(e.matches)bp();else ap()};if(mq.addEventListener)mq.addEventListener('change',mf);else if(mq.addListener)mq.addListener(mf)}
d.addEventListener('click',function(e){if(e.defaultPrevented||e.button>0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;var a=e.target.closest?e.target.closest('a[href^="#"]'):null;if(!a||(a.target&&a.target!=='_self')||a.hasAttribute('download'))return;var id=a.getAttribute('href').slice(1);try{id=decodeURIComponent(id)}catch(x){}var g=id&&d.getElementById(id);if(!g)return;for(var p=g;p&&p!==d.body;p=p.parentNode)if(p.tagName==='DETAILS'&&!p.open){go(id,true,true);e.preventDefault();return}});
var t=d.querySelector('.to-top');if(t){var on=false;var chk=function(){var y=w.pageYOffset||h.scrollTop||0,s=y>(w.innerHeight||h.clientHeight)*1.5;if(s!==on){on=s;if(s)t.removeAttribute('hidden');else t.setAttribute('hidden','')}};
w.addEventListener('scroll',chk);chk();
t.addEventListener('click',function(){var m=d.getElementById('main');if(m){m.setAttribute('tabindex','-1');foc(m)}w.scrollTo(0,0)})}
})();`;
const ELDER_TAIL = `<!--elder-ui--><button type="button" class="to-top" hidden><span class="to-top-arrow" aria-hidden="true">↑</span><span class="to-top-long">回到</span>最上面</button>
<script id="elder-ui">${ELDER_JS}</script><!--/elder-ui-->`;
function placeElderUI() {
  let n = 0;
  for (const f of allHtmlFiles()) {
    let html = read(f);
    const before = html;
    if (!html.includes('</header>') || !html.includes('</body>')) continue;
    html = html.replace(/<script id="fs-init">[\s\S]*?<\/script>\n?/g, '').replace(/<!--elder-ui-->[\s\S]*?<!--\/elder-ui-->\n?/g, '');
    if (/<meta charset="[^"]*">\n?/i.test(html)) html = html.replace(/(<meta charset="[^"]*">\n?)/i, m => (m.endsWith('\n') ? m : m + '\n') + FS_HEAD + '\n');
    else html = html.replace('<head>', '<head>\n' + FS_HEAD);
    html = html.replace('</header>', '</header>\n' + FS_BAR);
    const b = html.lastIndexOf('</body>');
    html = html.slice(0, b) + ELDER_TAIL + '\n' + html.slice(b);
    if (html !== before) { write(f, html); n++; }
  }
  console.log(`  placeElderUI: ${n} page(s)`);
}

// ---------------------------------------------------------------------------
// sitemap
// ---------------------------------------------------------------------------
// 頁面真正的更新日期:手寫衛教頁取其 JSON-LD dateModified;列表頁取最新文章日期;不知道就不寫(不灌當天日期)
function fileDateModified(f) {
  const p = path.join(ROOT, f);
  if (!fs.existsSync(p)) return null;
  const m = fs.readFileSync(p, 'utf8').match(/"dateModified"\s*:\s*"(\d{4}-\d{2}-\d{2})"/);
  return m ? m[1] : null;
}
const LISTING_PAGES = new Set(['index.html', 'posts.html', 'trials.html', 'guidelines.html', 'meetings.html', 'news.html']);
function lm(d) { return d ? `\n    <lastmod>${d}</lastmod>` : ''; }
function renderSitemap(articles, featured, quizzes) {
  const newest = articles.map(a => a.updated || a.date).filter(Boolean).sort().pop() || null;
  const videos = loadVideos();
  const newestVideo = videos.map(v => v.date).filter(Boolean).sort().pop() || null;
  const urls = BASE_PAGES.map(p => `  <url>
    <loc>${BASE_URL}/${p.f === 'index.html' ? '' : p.f}</loc>${lm(LISTING_PAGES.has(p.f) ? newest : fileDateModified(p.f))}
    <changefreq>${p.changefreq}</changefreq>
    <priority>${p.priority}</priority>
  </url>`);
  urls.push(`  <url>
    <loc>${BASE_URL}/featured.html</loc>
    <lastmod>${(featured[0] && featured[0].date) || TODAY}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>`);
  urls.push(`  <url>
    <loc>${BASE_URL}/videos.html</loc>${lm(newestVideo)}
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`);
  for (const h of HUBS) urls.push(`  <url>
    <loc>${BASE_URL}/${h.slug}.html</loc>${lm(newest)}
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>`);
  urls.push(`  <url>
    <loc>${BASE_URL}/topics.html</loc>${lm(newest)}
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`);
  for (const t of TOPICS) {
    const d = [...postsInTopic(t.slug).map(postModified), ...pagesInTopic(t.slug).map(fileDateModified)].filter(Boolean).sort().pop() || null;
    urls.push(`  <url>
    <loc>${BASE_URL}/topics/${t.slug}.html</loc>${lm(d)}
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`);
  }
  urls.push(`  <url>
    <loc>${BASE_URL}/clinic.html</loc>
    <lastmod>${TODAY}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>`);
  for (const a of articles) urls.push(`  <url>
    <loc>${BASE_URL}/posts/${a.slug}.html</loc>${lm(a.updated || a.date)}
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>`);
  for (const f of featured.filter(x => !featuredCanonical(x))) urls.push(`  <url>
    <loc>${BASE_URL}/featured/${f.slug}.html</loc>${lm(f.updated || f.date)}
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>`);
  urls.push(`  <url>
    <loc>${BASE_URL}/quizzes.html</loc>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>`);
  for (const q of (quizzes || [])) urls.push(`  <url>
    <loc>${BASE_URL}/quiz-${q.slug}.html</loc>${lm(q.updated)}
    <changefreq>monthly</changefreq>
    <priority>0.6</priority>
  </url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------
// replace the inner content of a <div> block, matching the correct closing tag
function replaceDivBlock(html, openTag, newInner) {
  const start = html.indexOf(openTag);
  if (start < 0) return html;
  const innerStart = start + openTag.length;
  const re = /<div[\s>]|<\/div>/g;
  re.lastIndex = innerStart;
  let depth = 1, m;
  while ((m = re.exec(html))) {
    if (m[0] === '</div>') {
      depth--;
      if (depth === 0) return html.slice(0, innerStart) + '\n' + newInner + '\n' + html.slice(m.index);
    } else depth++;
  }
  return html;
}

function categoryCard(a) {
  return `<a class="card" href="posts/${a.slug}.html">
<div class="card-header">
<span class="card-tag ${a.tagCls}">${escHtml(a.tagLabel)}</span>
<div class="card-title">${escHtml(a.title)}</div>
<div class="card-subtitle">${escHtml(a.subtitle)}</div>
<div class="card-meta">
${(a.meta || []).map(s => `<span>${escHtml(s)}</span>`).join('\n')}
</div>
</div>
<div class="card-footer">
<span class="read-btn">閱讀全文 &rarr;</span>
</div>
</a>`;
}

// auto-fill category listing pages (news/trials/guidelines/meetings) from articles.json
function buildCategoryPages(articles) {
  for (const [file, tags] of Object.entries(CATEGORY_PAGES)) {
    // 主分類看 tagCls;文章另外可用 alsoIn 同時列在其他分類(例如醫療新知裡以臨床試驗為主的文章,也列進臨床試驗)
    const list = articles.filter(a => tags.includes(a.tagCls) || (a.alsoIn || []).some(t => tags.includes(t)));
    const cards = list.map(categoryCard).join('\n\n');
    let html = read(file);
    html = replaceDivBlock(html, '<div class="cards">', cards);
    html = html.replace(/<div class="article-count">[^<]*<\/div>/, `<div class="article-count">${list.length} 篇文章</div>`);
    write(file, html);
    console.log(`  category ${file}: ${list.length} card(s)`);
  }
}

// ---------------------------------------------------------------------------
// 衛教知識測驗 — data/quizzes.json → quiz-<slug>.html + quizzes.html
// ---------------------------------------------------------------------------
function loadQuizzes() {
  const p = path.join(ROOT, 'data', 'quizzes.json');
  if (!fs.existsSync(p)) return [];
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function gaSnippet() {
  return `<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script>
<script>
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA_ID}');
</script>`;
}

function renderQuizPage(quiz) {
  const url = `${BASE_URL}/quiz-${quiz.slug}.html`;
  const desc = quiz.metaDesc || quiz.subtitle;
  const jsonld = {
    '@context': 'https://schema.org', '@type': 'MedicalWebPage',
    name: quiz.title, description: desc, url, inLanguage: 'zh-TW',
    author: { '@type': 'Person', name: '呂侑穎', jobTitle: '心臟內科醫師', url: `${BASE_URL}/about.html` },
    publisher: { '@type': 'Organization', name: '台安醫院心臟內科。呂侑穎醫師。臨床筆記' },
    mainEntityOfPage: url,
  };
  if (quiz.updated) jsonld.dateModified = quiz.updated;
  return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escHtml(quiz.title)} — 呂侑穎醫師</title>
<meta name="description" content="${escAttr(desc)}">
<meta name="keywords" content="${escAttr(quiz.keywords || '衛教測驗,呂侑穎')}">
<meta name="author" content="呂侑穎醫師">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${escAttr(quiz.title)}">
<meta property="og:description" content="${escAttr(quiz.subtitle)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:locale" content="zh_TW">
<meta property="og:site_name" content="台安醫院心臟內科。呂侑穎醫師。臨床筆記">
<meta property="og:image" content="${OG_IMAGE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${OG_IMAGE}">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<script type="application/ld+json">
${JSON.stringify(jsonld)}
</script>
${headLinks('')}
${gaSnippet()}
</head>
<body>

${shellHeader('quizzes.html', '')}

<nav class="crumb" aria-label="breadcrumb"><a href="index.html">首頁</a><span class="sep">›</span><a href="quizzes.html">知識測驗</a><span class="sep">›</span><span class="cur">${escHtml(quiz.shortTitle || quiz.title)}</span></nav>

<div class="hero">
<h1>${escHtml(quiz.title)}</h1>
<p>${escHtml(quiz.subtitle)}</p>
</div>

<div class="quiz-intro"><p>${quiz.intro}</p></div>

<div class="quiz-wrap">
<div id="quiz"></div>
<div class="quiz-score" id="score"></div>
</div>

<div class="quiz-wrap" style="padding-top:0">
<div class="source">
${quiz.source}${quiz.related ? `｜想看完整說明請見 <a href="${quiz.related}">${escHtml(quiz.relatedLabel || '衛教全文')}</a>` : ''}
</div>
</div>

${shellFooter('')}

<script>window.QUIZ_DATA = ${JSON.stringify(quiz.questions)};</script>
<script src="quiz.js"></script>

</body>
</html>
`;
}

function renderQuizzesIndex(quizzes) {
  const cards = quizzes.map(q => `<a class="card" href="quiz-${q.slug}.html">
<div class="card-header">
<span class="card-tag exam">知識測驗</span>
<div class="card-title">${escHtml(q.title)}</div>
<div class="card-subtitle">${escHtml(q.subtitle)}</div>
<div class="card-meta"><span>${q.questions.length} 題</span></div>
</div>
<div class="card-footer"><span class="read-btn">開始測驗 &rarr;</span></div>
</a>`).join('\n');
  const jsonld = {
    '@context': 'https://schema.org', '@type': 'CollectionPage',
    name: '衛教知識測驗', url: BASE_URL + '/quizzes.html', inLanguage: 'zh-TW',
    description: '心血管與健康衛教的互動小測驗，測完即時看正解與依據。',
  };
  return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>衛教知識測驗 — 呂侑穎醫師</title>
<meta name="description" content="心血管與健康衛教的互動小測驗：測完即時看正解與依據，整理自國際指南與臨床試驗。台安醫院心臟內科呂侑穎醫師。">
<meta name="keywords" content="衛教測驗,健康知識測驗,心臟衛教,維生素D 測驗,呂侑穎">
<meta name="author" content="呂侑穎醫師">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${BASE_URL}/quizzes.html">
<meta property="og:title" content="衛教知識測驗 — 台安醫院心臟內科。呂侑穎醫師。臨床筆記">
<meta property="og:description" content="心血管與健康衛教的互動小測驗：測完即時看正解與依據。">
<meta property="og:type" content="website">
<meta property="og:url" content="${BASE_URL}/quizzes.html">
<meta property="og:locale" content="zh_TW">
<meta property="og:site_name" content="台安醫院心臟內科。呂侑穎醫師。臨床筆記">
<meta property="og:image" content="${OG_IMAGE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${OG_IMAGE}">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<script type="application/ld+json">
${JSON.stringify(jsonld)}
</script>
${headLinks('')}
${gaSnippet()}
</head>
<body>

${shellHeader('quizzes.html', '')}

<div class="hero">
<h1>衛教知識測驗</h1>
<p>用互動小測驗，測測你的健康觀念——測完立刻看正解與依據</p>
</div>
<div class="article-count">${quizzes.length} 個測驗</div>

<div class="cards">
${cards}
</div>

${shellFooter('')}

</body>
</html>
`;
}

// ---------------------------------------------------------------------------
// 站內搜尋 — build 掃描各頁 title/description/keywords → search-index.json
// ---------------------------------------------------------------------------
// 欄位:t 標題、d 描述(副標)、k 關鍵字、u 網址、c 類別、tp 主題 slug 陣列、x 內文摘要(去標點,文章約 600 字;衛教頁=小標題)、dt 日期
// 同義詞(data/synonyms.json)與主題清單由 renderSearchPage 內嵌在 search.html,不另外讀檔
const SEARCH_BODY_CHARS = 600;
const plainText = s => decodeAllEnt(String(s || '')).replace(/https?:\/\/[^\s，。、；）)】」]+/g, ' ').replace(/[━─▎•・①-⑳\s\p{P}\p{S}]+/gu, ' ').replace(/\s+/g, ' ').trim();
function buildSearchIndex(articles, quizzes) {
  const items = [];
  const hubTopics = slug => TOPICS.filter(t => (t.hubs || []).includes(slug)).map(t => t.slug);
  const grab = (file, url, cat, extra = {}) => {
    if (!fs.existsSync(path.join(ROOT, file))) return;
    const html = read(file);
    const pick = re => { const m = html.match(re); return m ? m[1] : ''; };
    const title = decodeAllEnt(pick(/<title>([^<]*)<\/title>/).split(' — ')[0].trim());
    const desc = decodeAllEnt(pick(/name="description" content="([^"]*)"/));
    const kw = decodeAllEnt(pick(/name="keywords" content="([^"]*)"/));
    if (!title) return;
    const it = { t: title, d: desc, k: kw, u: url, c: cat };
    for (const [k, v] of Object.entries(extra)) if (v && (!Array.isArray(v) || v.length)) it[k] = v;
    items.push(it);
  };
  // 衛教頁:取 h2/h3 小標題當內文線索(例如 cath.html 的「費用與健保給付」)
  const headingsOf = f => [...read(f).replace(/<(nav|footer|header)[\s\S]*?<\/\1>/g, '').matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/g)]
    .map(m => plainText(m[1].replace(/<[^>]+>/g, ''))).filter(x => x && !/^(留言與回饋|同主題最新文章|常見問答)$/.test(x)).join(' ').slice(0, 400);
  for (const f of TOPIC_PAGES) grab(f, f, '衛教', { tp: PAGE_TOPICS[f] || [], x: fs.existsSync(path.join(ROOT, f)) ? headingsOf(f) : '' });
  [['health.html', '衛教專區'], ['about.html', '醫師介紹'], ['clinic.html', '門診時刻表'], ['risk.html', '風險計算'], ['featured.html', '精選閱讀']].forEach(([f, c]) => grab(f, f, c));
  for (const a of articles) grab(`posts/${a.slug}.html`, `posts/${a.slug}.html`, a.tagLabel || '文章', {
    tp: a.topics || [],
    k: [...(a.keywords || []), ...(a.meta || [])].join(' '),
    x: plainText(a.body).slice(0, SEARCH_BODY_CHARS),
    dt: a.date,
  });
  for (const q of quizzes) grab(`quiz-${q.slug}.html`, `quiz-${q.slug}.html`, '測驗');
  for (const h of HUBS) grab(`${h.slug}.html`, `${h.slug}.html`, '主題專區', { tp: hubTopics(h.slug) });
  for (const t of TOPICS) grab(`topics/${t.slug}.html`, `topics/${t.slug}.html`, '主題', { tp: [t.slug] });
  write('search-index.json', JSON.stringify(items));
  console.log(`  search-index.json: ${items.length} entries, ${(fs.statSync(path.join(ROOT, 'search-index.json')).size / 1024).toFixed(1)} KB`);
}
function loadSynonyms() {
  const p = path.join(ROOT, 'data', 'synonyms.json');
  if (!fs.existsSync(p)) return [];
  return JSON.parse(fs.readFileSync(p, 'utf8')).map(g => (g.related ? { t: g.terms, r: g.related } : { t: g.terms }));
}

function renderSearchPage() {
  return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>站內搜尋 — 呂侑穎醫師</title>
<meta name="description" content="搜尋台安醫院心臟內科呂侑穎醫師臨床筆記站內的衛教主題、文章與知識測驗。">
<meta name="robots" content="noindex, follow">
<link rel="canonical" href="${BASE_URL}/search.html">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
${headLinks('')}
${gaSnippet()}
</head>
<body>

${shellHeader('search.html', '')}

<div class="hero">
<h1>站內搜尋</h1>
<p>輸入關鍵字，搜尋衛教主題、文章與知識測驗</p>
</div>

<div class="search-box">
<input type="search" id="search-input" placeholder="例如：心悸、膽固醇、腳腫、支架、魚油…" autocomplete="off" autofocus aria-label="站內搜尋">
</div>
<div class="search-results" id="search-results"></div>

${shellFooter('')}

<script>
window.SEARCH_TOPICS=${JSON.stringify(TOPICS.map(t => ({ s: t.slug, n: t.name })))};
window.SEARCH_SYNONYMS=${JSON.stringify(loadSynonyms())};
</script>
<script src="search.js"></script>

</body>
</html>
`;
}

function main() {
  console.log('luknow build (v2)');
  const articles = loadArticles();
  ARTICLES = articles;
  ARTICLE_SLUGS = new Set(articles.map(a => a.slug));
  console.log(`  ${articles.length} articles loaded`);
  const featured = loadFeatured();
  const quizzes = loadQuizzes();
  const latest = loadLatest();
  HUBS = loadHubs();
  loadTopics();
  assertTopics(articles);
  console.log(`  ${featured.length} featured reads loaded`);
  const latestTitles = Array.isArray(latest) ? latest.map(x => x.title) : (latest ? [latest.title] : []);
  console.log(`  latest update: ${latestTitles.length ? latestTitles.join(' / ') : '(fallback to newest articles)'}`);

  write('index.html', renderHome(articles, featured, latest));
  console.log('  wrote index.html (branded homepage)');

  write('posts.html', renderNotesPage(articles));
  console.log('  wrote posts.html (全部臨床筆記)');

  write('clinic.html', renderClinic(CLINIC));
  console.log('  wrote clinic.html (門診時刻表)');

  fs.mkdirSync(path.join(ROOT, 'posts'), { recursive: true });
  for (const a of articles) write(`posts/${a.slug}.html`, renderPost(a));
  console.log(`  generated ${articles.length} posts/`);

  if (featured.length) {
    write('featured.html', renderFeaturedArchive(featured));
    fs.mkdirSync(path.join(ROOT, 'featured'), { recursive: true });
    const fPages = featured.filter(f => !f.post);
    for (const f of fPages) write(`featured/${f.slug}.html`, renderFeaturedPost(f));
    console.log(`  generated featured.html + ${fPages.length} featured/ (${featured.length - fPages.length} 筆直接指向文章)`);
  }

  const videos = loadVideos();
  if (videos.length) {
    write('videos.html', renderVideosPage(videos));
    console.log(`  wrote videos.html (${videos.length} 支短影音)`);
  }

  for (const h of HUBS) {
    write(`${h.slug}.html`, renderHubPage(h, articles, videos));
    console.log(`  wrote ${h.slug}.html (${h.title})`);
  }

  if (quizzes.length) {
    for (const q of quizzes) write(`quiz-${q.slug}.html`, renderQuizPage(q));
    write('quizzes.html', renderQuizzesIndex(quizzes));
    console.log(`  generated quizzes.html + ${quizzes.length} quiz page(s)`);
  }

  fs.mkdirSync(path.join(ROOT, 'topics'), { recursive: true });
  for (const t of TOPICS) write(`topics/${t.slug}.html`, renderTopicPage(t));
  write('topics.html', renderTopicsIndex());
  console.log(`  generated topics.html + ${TOPICS.length} topics/`);

  write('search.html', renderSearchPage());
  buildSearchIndex(articles, quizzes);
  console.log('  wrote search.html + search-index.json');

  let n = 0;
  for (const f of ROOT_HTML) {
    if (f === 'index.html') continue;
    if (applyShell(f, navActiveFor(f))) n++;
  }
  console.log(`  applyShell: updated ${n} root page(s)`);

  buildCategoryPages(articles);

  placeIllos();
  placeHubIllos();
  placeShare();
  placeHubLinks();
  placeTopicLatest();
  placeArticleVideos();
  placeComments();
  placeAnalytics();
  placeUpdatedDate();
  placeOgImages();
  placeElderUI();
  placePerf();

  write('sitemap.xml', renderSitemap(articles, featured, quizzes));
  console.log(`  sitemap.xml: ${(fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8').match(/<loc>/g) || []).length} urls`);
  assertPostDates(articles);
  console.log('done.');
}

main();
