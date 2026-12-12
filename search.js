/* 站內搜尋(2026-12-11 升級)— 讀 search-index.json,純前端
 * - 多個關鍵字用空白分開 = 全部都要符合(AND)
 * - 同義詞展開:window.SEARCH_SYNONYMS(build 從 data/synonyms.json 內嵌),
 *   terms 互為同義(權重 0.9),related 為單向延伸(權重 0.6)
 * - 排序:標題 > 主題/關鍵字 > 副標 > 內文
 * - 結果顯示主題標籤(命中的會亮起);找不到時給「試試這些主題」
 */
(function () {
  var input = document.getElementById('search-input');
  var out = document.getElementById('search-results');
  if (!input || !out) return;
  var idx = [];
  var TOPICS = window.SEARCH_TOPICS || [];
  var SYN = window.SEARCH_SYNONYMS || [];
  var TNAME = {};
  TOPICS.forEach(function (t) { TNAME[t.s] = t.n; });
  var W = { t: 100, tp: 60, k: 50, d: 30, x: 10 };
  var CAT_RANK = { '主題': 0, '主題專區': 1, '衛教': 2 };

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  // 小寫、全形英數轉半形、臺→台
  function norm(s) {
    return String(s || '').replace(/[！-～]/g, function (c) {
      return String.fromCharCode(c.charCodeAt(0) - 0xfee0);
    }).replace(/　/g, ' ').replace(/臺/g, '台').toLowerCase();
  }
  function reEsc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  // 同義詞:正規化後的詞 → 群組
  var synMap = {};
  SYN.forEach(function (g) {
    g.t.forEach(function (w) { (synMap[norm(w)] = synMap[norm(w)] || []).push(g); });
  });
  function expand(term) {
    var alts = [{ s: term, w: 1 }];
    var seen = {}; seen[term] = 1;
    function add(w, wt) { var n = norm(w); if (!seen[n]) { seen[n] = 1; alts.push({ s: n, w: wt }); } }
    (synMap[term] || []).forEach(function (g) {
      g.t.forEach(function (w) { add(w, 0.9); });
      (g.r || []).forEach(function (w) { add(w, 0.6); });
    });
    return alts;
  }
  // 短的英文縮寫(≤4 字母,例如 AF、LDL)要整個字符合,避免 AF 命中 safe
  function matcher(a) {
    if (/^[a-z0-9\-]{1,4}$/.test(a)) {
      var re = new RegExp('(^|[^a-z0-9])' + reEsc(a) + '(?![a-z0-9])');
      return function (txt) { return re.test(txt); };
    }
    return function (txt) { return txt.indexOf(a) !== -1; };
  }
  function prep(it) {
    var tpn = (it.tp || []).map(function (s) { return TNAME[s] || ''; });
    it._f = { t: norm(it.t), tp: norm(tpn.join(' ')), k: norm(it.k), d: norm(it.d), x: norm(it.x) };
    it._tpn = tpn;
  }

  function search(q) {
    var terms = norm(q).split(/\s+/).filter(Boolean);
    var plans = terms.map(function (t) {
      return expand(t).map(function (a) { return { s: a.s, w: a.w, m: matcher(a.s) }; });
    });
    var hits = [];
    idx.forEach(function (it) {
      var total = 0, inBody = [], hitTopics = {};
      for (var i = 0; i < plans.length; i++) {
        var best = 0, bestField = null, bestAlt = null;
        plans[i].forEach(function (a) {
          for (var f in W) {
            if (it._f[f] && a.m(it._f[f])) {
              var sc = W[f] * a.w;
              if (sc > best) { best = sc; bestField = f; bestAlt = a.s; }
            }
          }
          it._tpn.forEach(function (n, j) { if (n && a.m(norm(n))) hitTopics[it.tp[j]] = 1; });
        });
        if (!best) return;
        total += best;
        if (bestField === 'x') inBody.push(bestAlt);
      }
      hits.push({ it: it, score: total, body: inBody, hitTopics: hitTopics });
    });
    hits.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      var ra = CAT_RANK[a.it.c] !== undefined ? CAT_RANK[a.it.c] : 9;
      var rb = CAT_RANK[b.it.c] !== undefined ? CAT_RANK[b.it.c] : 9;
      if (ra !== rb) return ra - rb;
      return String(b.it.dt || '').localeCompare(String(a.it.dt || ''));
    });
    var extra = [];
    plans.forEach(function (p) { p.slice(1).forEach(function (a) { if (extra.indexOf(a.s) === -1) extra.push(a.s); }); });
    return { hits: hits, terms: terms, extra: extra };
  }

  function snippet(it, words) {
    var x = it.x || '', nx = norm(x);
    for (var i = 0; i < words.length; i++) {
      var p = nx.indexOf(words[i]);
      if (p === -1) continue;
      var s = Math.max(0, p - 24), e = Math.min(x.length, p + words[i].length + 40);
      return (s ? '…' : '') + esc(x.slice(s, p)) + '<mark>' + esc(x.slice(p, p + words[i].length)) + '</mark>' + esc(x.slice(p + words[i].length, e)) + (e < x.length ? '…' : '');
    }
    return '';
  }
  function topicButtons() {
    return '<div class="topic-chips">' + TOPICS.map(function (t) {
      return '<a class="topic-chip" href="topics/' + t.s + '.html">' + esc(t.n) + '</a>';
    }).join('') + '</div>';
  }

  function run(q) {
    var raw = (q || '').trim();
    if (!raw) { out.innerHTML = ''; return; }
    var r = search(raw);
    if (!r.hits.length) {
      out.innerHTML = '<p class="search-empty">找不到「' + esc(raw) + '」相關內容。關鍵字少一點、或換個說法試試。</p>' +
        '<div class="search-suggest"><p>試試這些主題:</p>' + topicButtons() + '</div>';
      return;
    }
    var html = '<p class="search-count">找到 ' + r.hits.length + ' 筆' + (r.terms.length > 1 ? '(同時符合「' + esc(r.terms.join('」「')) + '」)' : '') + '</p>';
    if (r.extra.length) html += '<p class="search-syn">也一併搜尋:' + esc(r.extra.slice(0, 8).join('、')) + (r.extra.length > 8 ? '…' : '') + '</p>';
    html += r.hits.map(function (h) {
      var it = h.it;
      var tps = (it.tp || []).map(function (s) {
        return TNAME[s] ? '<span class="sr-topic' + (h.hitTopics[s] ? ' hit' : '') + '">' + esc(TNAME[s]) + '</span>' : '';
      }).join('');
      var snip = h.body.length ? snippet(it, h.body) : '';
      return '<a class="search-result" href="' + it.u + '">' +
        '<span class="sr-cat">' + esc(it.c) + (it.dt ? '・' + esc(it.dt) : '') + '</span>' +
        '<span class="sr-title">' + esc(it.t) + '</span>' +
        '<span class="sr-desc">' + esc(it.d) + '</span>' +
        (snip ? '<span class="sr-snip">' + snip + '</span>' : '') +
        (tps ? '<span class="sr-topics">' + tps + '</span>' : '') + '</a>';
    }).join('');
    out.innerHTML = html;
  }

  var timer = null;
  function syncUrl(q) {
    if (!history.replaceState) return;
    var u = new URL(location.href);
    if (q) u.searchParams.set('q', q); else u.searchParams.delete('q');
    history.replaceState(null, '', u);
  }

  fetch('search-index.json').then(function (r) { return r.json(); }).then(function (data) {
    idx = data;
    idx.forEach(prep);
    var q = new URLSearchParams(location.search).get('q');
    if (q) { input.value = q; run(q); }
  }).catch(function () {
    out.innerHTML = '<p class="search-empty">搜尋索引載入失敗，請稍後再試。</p>';
  });

  input.addEventListener('input', function () {
    run(input.value);
    clearTimeout(timer);
    timer = setTimeout(function () { syncUrl(input.value.trim()); }, 400);
  });
})();
