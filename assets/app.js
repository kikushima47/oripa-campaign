/* オリキャン｜共通スクリプト
   - サイト別・種類別の絞り込み／キーワード検索／並び替え
   - 締切バッジの残り日数表示
   - モバイルメニュー
   - 掲載日から日が経ったときの注意表示
*/
(function () {
  "use strict";

  var UPDATED = new Date("2027-01-02T19:00:00+09:00");
  var STALE_AFTER_DAYS = 3;

  function toDate(s) {
    if (!s) return null;
    var d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  }

  function updateCountdowns() {
    var today = jstDay(new Date());
    var els = document.querySelectorAll("[data-countdown]");
    Array.prototype.forEach.call(els, function (el) {
      var end = toDate(el.getAttribute("data-countdown"));
      if (!end) return;
      var days = jstDay(end) - today;
      if (days < 0) el.textContent = "掲載時の期限を過ぎています";
      else if (days === 0) {
        var tm = (el.getAttribute("data-countdown") || "").match(/T(\d{2}):(\d{2})/);
        el.textContent = (tm && (tm[1] + ":" + tm[2]) !== "23:59") ? "本日" + tm[1] + ":" + tm[2] + "まで" : "本日23:59まで";
      }
      else el.textContent = "あと" + days + "日";
    });
  }

  /* ---------- 掲載が古くなったときの注意 ---------- */
  function updateStaleBanner() {
    var el = document.getElementById("staleBanner");
    if (!el) return;
    /* ページ本文に書かれた確認日時を優先する（過去版の記事でも正しく数える） */
    var base = UPDATED;
    var m = (el.textContent || "").match(/(\d{4})年(\d{1,2})月(\d{1,2})日\s*(\d{1,2}):(\d{2})/);
    if (m) {
      var parsed = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
      if (!isNaN(parsed.getTime())) base = parsed;
    }
    var days = Math.floor((Date.now() - base.getTime()) / 86400000);
    if (days >= STALE_AFTER_DAYS) {
      var span = el.querySelector("[data-stale-days]");
      if (span) span.textContent = days + "日";
      el.classList.add("show");
    }
  }

  /* ---------- 締切バッジ ---------- */
  // 日本時間の「日付」単位で残り日数を出す（時刻の切り捨てで1日ずれないように）
  function jstDay(d) {
    return Math.floor((d.getTime() + 9 * 3600000) / 86400000);
  }

  function updateDeadlines() {
    var today = jstDay(new Date());
    var badges = document.querySelectorAll(".badge-dl[data-end]");
    Array.prototype.forEach.call(badges, function (b) {
      var end = toDate(b.getAttribute("data-end"));
      if (!end) return;
      var label = b.getAttribute("data-label") || b.textContent.trim();
      var days = jstDay(end) - today;
      b.classList.remove("is-soon", "is-week", "is-past");
      var rel = b.querySelector(".rel");
      if (rel) rel.parentNode.removeChild(rel);

      if (days < 0) {
        b.classList.add("is-past");
        b.setAttribute("title", "掲載時点の期限です。最新の情報は公式でご確認ください。");
        return;
      }

      // 「当日24時」「毎日」など、ラベル自体が今日を表すものは残り日数を重ねない
      var skip = /当日|毎日|常設|要確認|開幕/.test(label);
      var text = "";
      if (days === 0) text = "本日";
      else if (days === 1) text = "あと1日";
      else if (days <= 7) text = "あと" + days + "日";

      if (days <= 1) b.classList.add("is-soon");
      else if (days <= 7) b.classList.add("is-week");

      if (text && !skip) {
        var s = document.createElement("span");
        s.className = "rel";
        s.textContent = text;
        b.insertBefore(s, b.firstChild);
      }
    });
  }

  /* ---------- 一覧の絞り込み ---------- */
  function initFilters() {
    var grid = document.getElementById("campGrid");
    if (!grid) return;
    var cards = Array.prototype.slice.call(grid.querySelectorAll(".camp"));
    var siteChips = Array.prototype.slice.call(document.querySelectorAll(".chip[data-filter-site]"));
    var typeChips = Array.prototype.slice.call(document.querySelectorAll(".chip[data-filter-type]"));
    var input = document.getElementById("q");
    var clearBtn = document.getElementById("clearQ");
    var sortSel = document.getElementById("sort");
    var countEl = document.getElementById("resultCount");
    var empty = document.getElementById("emptyState");
    var state = { site: "all", type: "all", q: "", sort: "deadline" };

    cards.forEach(function (c) {
      c.__text = (c.textContent + " " + (c.getAttribute("data-keywords") || "")).toLowerCase();
      c.__end = toDate(c.getAttribute("data-end"));
      c.__site = c.getAttribute("data-site");
    });

    function apply() {
      var shown = 0;
      cards.forEach(function (c) {
        var okSite = state.site === "all" || c.__site === state.site;
        var okType = state.type === "all" || (c.getAttribute("data-type") || "") === state.type;
        var okQ = !state.q || c.__text.indexOf(state.q) !== -1;
        var show = okSite && okType && okQ;
        c.style.display = show ? "" : "none";
        if (show) shown++;
      });
      if (countEl) countEl.textContent = shown;
      if (empty) empty.classList.toggle("show", shown === 0);

      var order = cards.slice().sort(function (a, b) {
        if (state.sort === "site") {
          var ai = a.getAttribute("data-order") - 0, bi = b.getAttribute("data-order") - 0;
          if (ai !== bi) return ai - bi;
          return (a.__end ? a.__end.getTime() : Infinity) - (b.__end ? b.__end.getTime() : Infinity);
        }
        if (state.sort === "new") {
          var an = a.getAttribute("data-type") === "new" ? 0 : 1;
          var bn = b.getAttribute("data-type") === "new" ? 0 : 1;
          if (an !== bn) return an - bn;
          return (a.__end ? a.__end.getTime() : Infinity) - (b.__end ? b.__end.getTime() : Infinity);
        }
        return (a.__end ? a.__end.getTime() : Infinity) - (b.__end ? b.__end.getTime() : Infinity);
      });
      order.forEach(function (c) { grid.appendChild(c); });
    }

    siteChips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        state.site = chip.getAttribute("data-filter-site");
        siteChips.forEach(function (c) { c.setAttribute("aria-pressed", String(c === chip)); });
        apply();
      });
    });
    typeChips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        state.type = chip.getAttribute("data-filter-type");
        typeChips.forEach(function (c) { c.setAttribute("aria-pressed", String(c === chip)); });
        apply();
      });
    });
    if (input) {
      input.addEventListener("input", function () {
        state.q = input.value.trim().toLowerCase();
        if (clearBtn) clearBtn.classList.toggle("show", state.q.length > 0);
        apply();
      });
      input.addEventListener("search", function () {
        if (!input.value) {
          state.q = "";
          if (clearBtn) clearBtn.classList.remove("show");
          apply();
        }
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        input.value = "";
        state.q = "";
        clearBtn.classList.remove("show");
        input.focus();
        apply();
      });
    }
    if (sortSel) {
      sortSel.addEventListener("change", function () {
        state.sort = sortSel.value;
        apply();
      });
    }
    apply();
  }

  /* ---------- モバイルメニュー ---------- */
  function initNav() {
    var btn = document.getElementById("navToggle");
    var nav = document.getElementById("globalNav");
    if (!btn || !nav) return;
    btn.addEventListener("click", function () {
      var open = document.body.classList.toggle("nav-open");
      btn.setAttribute("aria-expanded", String(open));
      btn.textContent = open ? "閉じる" : "メニュー";
    });
  }

  /* ---------- 目次（スマホでは閉じておく） ---------- */
  function initToc() {
    var toc = document.getElementById("tocBox");
    if (!toc) return;
    var mq = window.matchMedia("(max-width: 960px)");
    function sync() {
      if (mq.matches) toc.removeAttribute("open");
      else toc.setAttribute("open", "");
    }
    sync();
    if (mq.addEventListener) mq.addEventListener("change", sync);
    toc.addEventListener("click", function (e) {
      var a = e.target.closest ? e.target.closest("a") : null;
      if (a && mq.matches) toc.removeAttribute("open");
    });
  }

  function ready(fn) {
    if (document.readyState !== "loading") fn();
    else document.addEventListener("DOMContentLoaded", fn);
  }

  ready(function () {
    updateStaleBanner();
    updateDeadlines();
    updateCountdowns();
    initFilters();
    initNav();
    initToc();
  });
})();
