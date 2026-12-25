/* Quiz player. The server renders the start screen and every question
   (crawlable, no layout shift); this script only drives the flow:
   Start -> select answer -> Next -> result. Scored quizzes get one of four
   tiers by percentage of correct answers (cfg.thresholds), a tier text, a
   call-to-action with an ad, and the correct answers at the very end.
   Scoring uses data attributes rendered by views/quiz.js (data-correct on
   questions, data-vote on personality options). */
(function () {
  var root = document.querySelector("[data-quiz]");
  var cfgEl = document.querySelector("[data-quiz-config]");
  if (!root || !cfgEl) return;
  var cfg = JSON.parse(cfgEl.textContent);
  var L = cfg.labels;
  var type = cfg.type;
  var total = cfg.total;

  var questions = Array.prototype.slice.call(root.querySelectorAll("[data-question]"));
  var progressLabel = root.querySelector("[data-progress-label]");
  var progressBar = root.querySelector("[data-progress-bar]");
  var progressTrack = root.querySelector("[data-progress-track]");
  var startBox = root.querySelector("[data-start]");
  var startBtn = root.querySelector("[data-start-btn]");
  var stageBox = root.querySelector("[data-stage]");
  var nextBtn = root.querySelector("[data-next]");
  var resultBox = root.querySelector("[data-result]");
  var adTpl = root.querySelector("[data-ad-template]");

  var current = 0;
  var picks = [];

  // Selecting an answer only marks it (and can be changed); nothing is scored
  // until the visitor presses Next. Scored quizzes get a per-question review
  // (with explanations) on the result screen.
  var SELECTED = ["border-indigo-500", "bg-indigo-50", "dark:bg-indigo-900/30"];
  var MARK_ON = ["bg-indigo-600", "border-indigo-600"];
  var MARK_OFF = ["border-slate-400", "dark:border-slate-500"];
  var BASE_BORDER = ["border-slate-300", "dark:border-slate-600"];

  function setSelected(opt, on) {
    var mark = opt.querySelector("[data-mark]");
    var tick = mark && mark.firstElementChild;
    opt.setAttribute("aria-checked", on ? "true" : "false");
    if (on) {
      BASE_BORDER.forEach(function (c) { opt.classList.remove(c); });
      SELECTED.forEach(function (c) { opt.classList.add(c); });
    } else {
      SELECTED.forEach(function (c) { opt.classList.remove(c); });
      BASE_BORDER.forEach(function (c) { opt.classList.add(c); });
    }
    if (mark) {
      MARK_OFF.forEach(function (c) { mark.classList.toggle(c, !on); });
      MARK_ON.forEach(function (c) { mark.classList.toggle(c, on); });
    }
    if (tick) tick.classList.toggle("opacity-0", !on);
  }

  function fmt(tpl, vars) {
    return tpl.replace(/\{(\w+)\}/g, function (_, k) { return vars[k] != null ? vars[k] : ""; });
  }

  function optionsOf(i) {
    return Array.prototype.slice.call(questions[i].querySelectorAll("[data-option]"));
  }

  function show(i) {
    current = i;
    questions.forEach(function (q, k) { q.hidden = k !== i; });
    progressLabel.textContent = fmt(L.questionOf, { n: i + 1, total: total });
    progressBar.style.width = ((i + 1) / total) * 100 + "%";
    progressTrack.setAttribute("aria-valuenow", String(i));
    nextBtn.disabled = picks[i] == null;
    nextBtn.textContent = i === total - 1 ? L.seeResult : L.next;
    keepInView();
  }

  // Keep the whole card on screen (sticky header offset comes from scroll-mt).
  function keepInView() {
    var r = root.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight) root.scrollIntoView({ block: "start" });
  }

  function select(btn) {
    var opts = optionsOf(current);
    opts.forEach(function (o) { setSelected(o, o === btn); });
    picks[current] = Number(btn.getAttribute("data-index"));
    nextBtn.disabled = false;
  }

  function scoreOf() {
    var n = 0;
    questions.forEach(function (q, i) {
      if (picks[i] === Number(q.getAttribute("data-correct"))) n++;
    });
    return n;
  }

  function percentOf(score) {
    return Math.round((score / total) * 100);
  }

  // Scored: highest tier whose threshold the percentage reaches.
  function pickResult() {
    if (type === "scored") {
      var pct = percentOf(scoreOf());
      var idx = 0;
      cfg.thresholds.forEach(function (min, j) { if (pct >= min) idx = j; });
      return cfg.results[idx];
    }
    var counts = cfg.results.map(function () { return 0; });
    questions.forEach(function (q, i) {
      var opt = optionsOf(i)[picks[i]];
      if (opt) counts[Number(opt.getAttribute("data-vote"))]++;
    });
    var top = 0;
    counts.forEach(function (c, k) { if (c > counts[top]) top = k; });
    return cfg.results[top];
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // "Correct answers" list for scored quizzes: the right option for every
  // question, whether the visitor got it, explanation. Shown in a modal.
  function buildReview() {
    var wrap = el("div", "text-left");
    var list = el("ol", "flex flex-col gap-3");
    questions.forEach(function (q, i) {
      var correctIdx = Number(q.getAttribute("data-correct"));
      var ok = picks[i] === correctIdx;
      var opts = optionsOf(i);
      var item = el("li", "rounded-xl border p-4 " + (ok
        ? "border-emerald-300 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-900/20"
        : "border-red-300 bg-red-50 dark:border-red-700 dark:bg-red-900/20"));
      item.appendChild(el("p", "text-xs font-bold uppercase tracking-wide " + (ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-600 dark:text-red-400"), (ok ? "✓ " + L.correct : "✗ " + L.wrong)));
      item.appendChild(el("p", "mt-1 font-semibold text-slate-900 dark:text-slate-100", (i + 1) + ". " + q.querySelector("h2").textContent));
      var ul = el("ul", "mt-2 flex flex-col gap-1 text-sm");
      if (!ok && picks[i] != null && opts[picks[i]]) {
        ul.appendChild(el("li", "text-red-700 dark:text-red-300 line-through", "✗ " + opts[picks[i]].textContent.trim()));
      }
      ul.appendChild(el("li", "text-emerald-800 dark:text-emerald-300 font-medium", "✓ " + opts[correctIdx].textContent.trim()));
      item.appendChild(ul);
      var ex = q.querySelector("[data-explanation]");
      if (ex) item.appendChild(el("p", "mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed", ex.textContent));
      list.appendChild(item);
    });
    wrap.appendChild(list);
    return wrap;
  }

  // Native <dialog>: focus trap, Esc and backdrop handled by the browser.
  function buildDetailsDialog() {
    var dlg = document.createElement("dialog");
    dlg.className = "m-auto w-[min(42rem,calc(100vw-1.5rem))] max-h-[85vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-0 text-slate-900 dark:text-slate-100 shadow-xl backdrop:bg-black/60";
    var head = el("div", "sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-5 py-3");
    head.appendChild(el("h3", "text-lg font-bold", L.answersTitle));
    var x = el("button", "shrink-0 rounded-md px-2 py-1 text-2xl leading-none text-slate-500 hover:text-slate-900 dark:hover:text-slate-100", "×");
    x.type = "button";
    x.setAttribute("aria-label", L.close);
    x.addEventListener("click", function () { dlg.close(); });
    head.appendChild(x);
    var body = el("div", "p-5");
    body.appendChild(buildReview());
    dlg.appendChild(head);
    dlg.appendChild(body);
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
    return dlg;
  }

  // Circular percentage gauge (SVG), colour follows the tier.
  var SVG_NS = "http://www.w3.org/2000/svg";
  function buildRing(pct, tier) {
    var colors = ["text-red-500", "text-amber-500", "text-sky-500", "text-emerald-500"];
    var r = 42, c = 2 * Math.PI * r;
    var box = el("div", "relative mx-auto h-28 w-28 shrink-0");
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("class", "h-full w-full -rotate-90");
    svg.setAttribute("aria-hidden", "true");
    [["text-slate-200 dark:text-slate-700", c], [colors[tier] || colors[0], c * (1 - pct / 100)]].forEach(function (p) {
      var circle = document.createElementNS(SVG_NS, "circle");
      circle.setAttribute("cx", "50"); circle.setAttribute("cy", "50"); circle.setAttribute("r", String(r));
      circle.setAttribute("fill", "none"); circle.setAttribute("stroke", "currentColor");
      circle.setAttribute("stroke-width", "9"); circle.setAttribute("stroke-linecap", "round");
      circle.setAttribute("stroke-dasharray", String(c));
      circle.setAttribute("stroke-dashoffset", String(p[1]));
      circle.setAttribute("class", p[0]);
      svg.appendChild(circle);
    });
    box.appendChild(svg);
    box.appendChild(el("span", "absolute inset-0 flex items-center justify-center text-2xl font-extrabold text-slate-900 dark:text-slate-100", pct + "%"));
    return box;
  }

  function showResult() {
    var r = pickResult();
    stageBox.hidden = true;
    resultBox.innerHTML = "";

    if (type === "scored") {
      var score = scoreOf();
      var pct = percentOf(score);
      var tier = cfg.results.indexOf(r);
      resultBox.appendChild(buildRing(pct, tier));
      resultBox.appendChild(el("p", "mt-3 text-sm font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400", fmt(L.score, { score: score, total: total })));
    } else {
      resultBox.appendChild(el("p", "text-sm font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400", L.resultLabel));
    }
    resultBox.appendChild(el("h2", "mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 leading-tight", r.title));
    if (r.description) resultBox.appendChild(el("p", "mx-auto mt-3 max-w-xl text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line", r.description));

    // Tier call-to-action, then the ad it points at.
    if (adTpl) {
      var promo = el("div", "mx-auto mt-6 max-w-xl");
      if (r.cta) promo.appendChild(el("p", "mb-3 text-lg font-bold text-slate-900 dark:text-slate-100 leading-snug", r.cta));
      promo.appendChild(adTpl.content.cloneNode(true));
      resultBox.appendChild(promo);
    }

    var actions = el("div", "mt-6 flex flex-wrap items-center justify-center gap-3");
    var again = el("button", "inline-flex items-center justify-center rounded-lg px-5 py-2.5 text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors", L.restart);
    again.type = "button";
    again.addEventListener("click", restart);
    var share = el("button", "inline-flex items-center justify-center rounded-lg px-5 py-2.5 text-sm font-semibold border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors", L.copyLink);
    share.type = "button";
    share.addEventListener("click", function () {
      var url = location.origin + location.pathname;
      if (navigator.share) {
        navigator.share({ title: document.title, url: url }).catch(function () {});
        return;
      }
      if (navigator.clipboard) {
        navigator.clipboard.writeText(url).then(function () {
          share.textContent = L.copied;
          setTimeout(function () { share.textContent = L.copyLink; }, 2000);
        });
      }
    });
    actions.appendChild(again);
    if (type === "scored") {
      var dlg = buildDetailsDialog();
      var details = el("button", "inline-flex items-center justify-center rounded-lg px-5 py-2.5 text-sm font-semibold border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors", L.details);
      details.type = "button";
      details.addEventListener("click", function () { dlg.showModal(); });
      actions.appendChild(details);
      resultBox.appendChild(dlg);
    }
    actions.appendChild(share);
    resultBox.appendChild(actions);

    resultBox.hidden = false;
    resultBox.focus({ preventScroll: true });
    root.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function start() {
    startBox.hidden = true;
    stageBox.hidden = false;
    show(0);
    root.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function restart() {
    picks = [];
    questions.forEach(function (q, i) {
      optionsOf(i).forEach(function (o) { setSelected(o, false); });
    });
    resultBox.hidden = true;
    resultBox.innerHTML = "";
    startBox.hidden = true;
    stageBox.hidden = false;
    show(0);
    root.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  root.addEventListener("click", function (e) {
    var opt = e.target.closest("[data-option]");
    if (opt && root.contains(opt)) select(opt);
  });
  startBtn.addEventListener("click", start);
  nextBtn.addEventListener("click", function () {
    if (nextBtn.disabled) return;
    if (current < total - 1) show(current + 1);
    else showResult();
  });
})();
