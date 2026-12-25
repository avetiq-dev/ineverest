/* Quiz player. The server renders every question (crawlable, no layout
   shift); this script only drives the flow: answer -> feedback -> next ->
   result. Scoring uses data attributes rendered by views/quiz.js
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
  var feedback = root.querySelector("[data-feedback]");
  var nextBtn = root.querySelector("[data-next]");
  var resultBox = root.querySelector("[data-result]");
  var nextRow = nextBtn.parentNode;

  var current = 0;
  var score = 0;
  var votes = [];
  var answered = false;

  var STATE = {
    correct: ["border-emerald-500", "bg-emerald-50", "dark:bg-emerald-900/30"],
    wrong: ["border-red-500", "bg-red-50", "dark:bg-red-900/30"],
    chosen: ["border-indigo-500", "bg-indigo-50", "dark:bg-indigo-900/30"],
    dim: ["opacity-60"],
  };
  var BASE_BORDER = ["border-slate-300", "dark:border-slate-600"];

  function mark(el, cls) {
    BASE_BORDER.forEach(function (c) { el.classList.remove(c); });
    cls.forEach(function (c) { el.classList.add(c); });
  }

  function fmt(tpl, vars) {
    return tpl.replace(/\{(\w+)\}/g, function (_, k) { return vars[k] != null ? vars[k] : ""; });
  }

  function show(i) {
    current = i;
    answered = false;
    questions.forEach(function (q, k) { q.hidden = k !== i; });
    progressLabel.textContent = fmt(L.questionOf, { n: i + 1, total: total });
    progressBar.style.width = ((i + 1) / total) * 100 + "%";
    progressTrack.setAttribute("aria-valuenow", String(i));
    feedback.textContent = "";
    feedback.className = "mt-4 text-sm font-semibold min-h-[1.25rem]";
    nextBtn.disabled = true;
    nextBtn.textContent = i === total - 1 ? L.seeResult : L.next;
    var first = questions[i].querySelector("[data-option]");
    if (first && i > 0) first.focus({ preventScroll: true });
    // Questions can have different heights (images): if the card's top is
    // scrolled out of view, bring it back so the new question is visible.
    if (i > 0 && root.getBoundingClientRect().top < 0) root.scrollIntoView({ block: "start" });
  }

  function answer(btn) {
    if (answered) return;
    answered = true;
    var q = questions[current];
    var opts = Array.prototype.slice.call(q.querySelectorAll("[data-option]"));
    opts.forEach(function (o) { o.disabled = true; });

    if (type === "scored") {
      var correctIdx = Number(q.getAttribute("data-correct"));
      var chosenIdx = Number(btn.getAttribute("data-index"));
      var ok = chosenIdx === correctIdx;
      if (ok) score++;
      mark(opts[correctIdx], STATE.correct);
      if (!ok) {
        mark(btn, STATE.wrong);
      }
      opts.forEach(function (o, k) {
        if (k !== correctIdx && k !== chosenIdx) STATE.dim.forEach(function (c) { o.classList.add(c); });
      });
      feedback.textContent = ok ? L.correct : L.wrong;
      feedback.classList.add(ok ? "text-emerald-600" : "text-red-500");
      var ex = q.querySelector("[data-explanation]");
      if (ex) ex.hidden = false;
    } else {
      votes.push(Number(btn.getAttribute("data-result")));
      mark(btn, STATE.chosen);
      opts.forEach(function (o) { if (o !== btn) STATE.dim.forEach(function (c) { o.classList.add(c); }); });
    }
    nextBtn.disabled = false;
    nextBtn.focus({ preventScroll: true });
  }

  function pickResult() {
    if (type === "scored") {
      var best = null;
      cfg.results.forEach(function (r) {
        if (r.minScore <= score && (best === null || r.minScore > best.minScore)) best = r;
      });
      return best || cfg.results[0];
    }
    var counts = cfg.results.map(function () { return 0; });
    votes.forEach(function (v) { counts[v]++; });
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

  function showResult() {
    var r = pickResult();
    progressBox.hidden = true;
    questionsBox.hidden = true;
    feedback.hidden = true;
    nextRow.hidden = true;
    resultBox.innerHTML = "";

    if (type === "scored") {
      resultBox.appendChild(el("p", "text-sm font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400", fmt(L.score, { score: score, total: total })));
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

    resultBox.hidden = false;
    resultBox.focus({ preventScroll: true });
    root.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function restart() {
    score = 0;
    votes = [];
    questions.forEach(function (q) {
      var ex = q.querySelector("[data-explanation]");
      if (ex) ex.hidden = true;
      q.querySelectorAll("[data-option]").forEach(function (o) {
        o.disabled = false;
        o.classList.remove.apply(o.classList, STATE.correct.concat(STATE.wrong, STATE.chosen, STATE.dim));
        BASE_BORDER.forEach(function (c) { o.classList.add(c); });
      });
    });
    resultBox.hidden = true;
    progressBox.hidden = false;
    questionsBox.hidden = false;
    feedback.hidden = false;
    nextRow.hidden = false;
    show(0);
    root.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  root.addEventListener("click", function (e) {
    var opt = e.target.closest("[data-option]");
    if (opt && root.contains(opt)) answer(opt);
  });
  nextBtn.addEventListener("click", function () {
    if (nextBtn.disabled) return;
    if (current < total - 1) show(current + 1);
    else showResult();
  });
})();
