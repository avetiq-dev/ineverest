/* Quiz player. The server renders every question (crawlable, no layout
   shift); this script only drives the flow: select answer -> next ->
   result (scored quizzes also get a per-question review). Scoring uses data attributes rendered by views/quiz.js
   (data-correct on questions, data-result on personality options). */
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
  var progressBox = root.querySelector("[data-progress]");
  var questionsBox = root.querySelector("[data-questions]");
  var nextBtn = root.querySelector("[data-next]");
  var resultBox = root.querySelector("[data-result]");
  var nextRow = nextBtn.parentNode;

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
    // Questions can have different heights (images): if the card's top is
    // scrolled out of view, bring it back so the new question is visible.
    if (i > 0 && root.getBoundingClientRect().top < 0) root.scrollIntoView({ block: "start" });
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

  function pickResult() {
    var score = scoreOf();
    if (type === "scored") {
      var best = null;
      cfg.results.forEach(function (r) {
        if (r.minScore <= score && (best === null || r.minScore > best.minScore)) best = r;
      });
      return best || cfg.results[0];
    }
    var counts = cfg.results.map(function () { return 0; });
    questions.forEach(function (q, i) {
      var opt = optionsOf(i)[picks[i]];
      if (opt) counts[Number(opt.getAttribute("data-result"))]++;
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

  // Per-question review for scored quizzes: your answer, the correct one, explanation.
  function buildReview() {
    var wrap = el("ol", "mt-8 flex flex-col gap-4 text-left");
    questions.forEach(function (q, i) {
      var correctIdx = Number(q.getAttribute("data-correct"));
      var ok = picks[i] === correctIdx;
      var item = el("li", "rounded-xl border p-4 " + (ok
        ? "border-emerald-300 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-900/20"
        : "border-red-300 bg-red-50 dark:border-red-700 dark:bg-red-900/20"));
      item.appendChild(el("p", "text-xs font-bold uppercase tracking-wide " + (ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-600 dark:text-red-400"), (ok ? "✓ " + L.correct : "✗ " + L.wrong)));
      item.appendChild(el("p", "mt-1 font-semibold text-slate-900 dark:text-slate-100", fmt(L.questionOf, { n: i + 1, total: total }) + " — " + q.querySelector("h2").textContent));
      var opts = optionsOf(i);
      var ul = el("ul", "mt-2 flex flex-col gap-1 text-sm");
      opts.forEach(function (o, k) {
        var isCorrect = k === correctIdx;
        var isPick = k === picks[i];
        if (!isCorrect && !isPick) return;
        var mark = isCorrect ? "✓ " : "✗ ";
        var cls = isCorrect ? "text-emerald-800 dark:text-emerald-300 font-medium" : "text-red-700 dark:text-red-300 line-through";
        ul.appendChild(el("li", cls, mark + o.textContent.trim()));
      });
      item.appendChild(ul);
      var ex = q.querySelector("[data-explanation]");
      if (ex) item.appendChild(el("p", "mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed", ex.textContent));
      wrap.appendChild(item);
    });
    return wrap;
  }

  function showResult() {
    var r = pickResult();
    progressBox.hidden = true;
    questionsBox.hidden = true;
    nextRow.hidden = true;
    resultBox.innerHTML = "";

    if (type === "scored") {
      resultBox.appendChild(el("p", "text-sm font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400", fmt(L.score, { score: scoreOf(), total: total })));
    } else {
      resultBox.appendChild(el("p", "text-sm font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400", L.resultLabel));
    }
    resultBox.appendChild(el("h2", "mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 leading-tight", r.title));
    if (r.description) resultBox.appendChild(el("p", "mt-3 text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line", r.description));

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
    actions.appendChild(share);
    resultBox.appendChild(actions);

    if (type === "scored") resultBox.appendChild(buildReview());

    resultBox.hidden = false;
    resultBox.focus({ preventScroll: true });
    root.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function restart() {
    picks = [];
    questions.forEach(function (q, i) {
      optionsOf(i).forEach(function (o) { setSelected(o, false); });
    });
    resultBox.hidden = true;
    progressBox.hidden = false;
    questionsBox.hidden = false;
    nextRow.hidden = false;
    show(0);
    root.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  root.addEventListener("click", function (e) {
    var opt = e.target.closest("[data-option]");
    if (opt && root.contains(opt)) select(opt);
  });
  nextBtn.addEventListener("click", function () {
    if (nextBtn.disabled) return;
    if (current < total - 1) show(current + 1);
    else showResult();
  });
})();
