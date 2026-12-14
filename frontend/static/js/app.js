/**
 * CyberType — Frontend Client
 * Communicates with the Python Flask API (/api/start-test, /api/submit-test)
 * and updates the typing interface and result report.
 */

(() => {
  "use strict";

  const API = {
    startTest: "/api/start-test",
    submitTest: "/api/submit-test",
  };

  const MODE_META = {
    easy: { title: "Easy Mode", label: "1 Sentence", color: "#10b981" },
    medium: { title: "Medium Mode", label: "5 Sentences", color: "#06b6d4" },
    hard: { title: "Hard Mode", label: "10 Sentences", color: "#ec4899" },
  };

  const state = {
    mode: "easy",
    testId: null,
    sentences: [],
    targetText: "",
    charSpans: [],
    hasStarted: false,
    startTime: null,
    elapsedSeconds: 0,
    timerId: null,
    isSubmitting: false,
    lastResults: null,
  };

  const views = {
    modeSelection: document.getElementById("view-mode-selection"),
    typingTest: document.getElementById("view-typing-test"),
    results: document.getElementById("view-results"),
  };

  const el = {
    brandLogo: document.getElementById("brand-logo"),
    modeCards: document.querySelectorAll(".mode-card"),
    activeModeDot: document.getElementById("active-mode-dot"),
    activeModeName: document.getElementById("active-mode-name"),
    activeSentenceCount: document.getElementById("active-sentence-count"),
    liveTimer: document.getElementById("live-timer"),
    liveAccuracy: document.getElementById("live-accuracy"),
    liveProgressChars: document.getElementById("live-progress-chars"),
    progressBar: document.getElementById("test-progress-bar"),
    typingStatusHint: document.getElementById("typing-status-hint"),
    textToType: document.getElementById("text-to-type"),
    typingInput: document.getElementById("typing-input"),
    inputWordCount: document.getElementById("input-word-count"),
    inputCharCount: document.getElementById("input-char-count"),
    btnCancelTest: document.getElementById("btn-cancel-test"),
    btnRestartTest: document.getElementById("btn-restart-test"),
    btnSubmitTest: document.getElementById("btn-submit-test"),
    resRatingPill: document.getElementById("res-rating-pill"),
    resModeTag: document.getElementById("res-mode-tag"),
    resWpm: document.getElementById("res-wpm"),
    resGrossWpm: document.getElementById("res-gross-wpm"),
    resCpm: document.getElementById("res-cpm"),
    resAccuracy: document.getElementById("res-accuracy"),
    resAccuracyDesc: document.getElementById("res-accuracy-desc"),
    resTimeTaken: document.getElementById("res-time-taken"),
    resTimeDetail: document.getElementById("res-time-detail"),
    resTotalChars: document.getElementById("res-total-chars"),
    resCorrectChars: document.getElementById("res-correct-chars"),
    resIncorrectChars: document.getElementById("res-incorrect-chars"),
    resTypedChars: document.getElementById("res-typed-chars"),
    resSpellingCount: document.getElementById("res-spelling-count"),
    spellingErrorsContent: document.getElementById("spelling-errors-content"),
    diffViewerContent: document.getElementById("diff-viewer-content"),
    btnRetest: document.getElementById("btn-retest"),
    btnRetrySame: document.getElementById("btn-retry-same"),
    btnCopyStats: document.getElementById("btn-copy-stats"),
    toastContainer: document.getElementById("toast-container"),
  };

  function switchView(name) {
    Object.entries(views).forEach(([key, section]) => {
      section.classList.toggle("hidden-view", key !== name);
      section.classList.toggle("active-view", key === name);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function showToast(message) {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    el.toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), 2600);
  }

  function updateTimerDisplay(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = (seconds % 60).toFixed(1).padStart(4, "0");
    el.liveTimer.textContent = `${String(mins).padStart(2, "0")}:${secs}`;
  }

  function startTimer() {
    state.startTime = performance.now();
    state.hasStarted = true;
    el.typingStatusHint.textContent = "Test active — keep typing";
    el.typingStatusHint.style.color = "var(--emerald)";

    clearInterval(state.timerId);
    state.timerId = setInterval(() => {
      state.elapsedSeconds = (performance.now() - state.startTime) / 1000;
      updateTimerDisplay(state.elapsedSeconds);
    }, 100);
  }

  function resetTimer() {
    clearInterval(state.timerId);
    state.timerId = null;
    state.startTime = null;
    state.elapsedSeconds = 0;
    state.hasStarted = false;
    updateTimerDisplay(0);
  }

  function renderTargetText() {
    el.textToType.innerHTML = "";
    state.charSpans = [];
    const fragment = document.createDocumentFragment();
    let idx = 0;

    state.sentences.forEach((sentence, sIdx) => {
      if (state.sentences.length > 1) {
        const marker = document.createElement("span");
        marker.className = "sentence-marker mono";
        marker.textContent = `[${sIdx + 1}/${state.sentences.length}]`;
        fragment.appendChild(marker);
      }

      for (const ch of sentence) {
        const span = document.createElement("span");
        span.textContent = ch;
        span.className = idx === 0 ? "char-current" : "char-pending";
        fragment.appendChild(span);
        state.charSpans.push(span);
        idx++;
      }

      if (sIdx < state.sentences.length - 1) {
        const space = document.createElement("span");
        space.textContent = " ";
        space.className = "char-pending";
        fragment.appendChild(space);
        state.charSpans.push(space);
        idx++;
      }
    });

    el.textToType.appendChild(fragment);
    el.liveProgressChars.textContent = `0 / ${state.targetText.length}`;
  }

  async function startTest(mode) {
    state.mode = mode;
    resetTimer();

    const meta = MODE_META[mode] || MODE_META.easy;
    el.activeModeName.textContent = meta.title;
    el.activeSentenceCount.textContent = meta.label;
    el.activeModeDot.style.background = meta.color;

    el.typingInput.value = "";
    el.typingInput.disabled = false;
    el.btnSubmitTest.disabled = false;
    el.progressBar.style.width = "0%";
    el.liveAccuracy.textContent = "100%";
    el.liveProgressChars.textContent = "0 / 0";
    el.inputWordCount.textContent = "0 words";
    el.inputCharCount.textContent = "0 chars";
    el.typingStatusHint.textContent = "Start typing below to start timer";
    el.typingStatusHint.style.color = "var(--cyan)";
    el.textToType.innerHTML = `<span class="char-pending">Loading sentences...</span>`;

    switchView("typingTest");

    try {
      const response = await fetch(API.startTest, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Unable to load sentences.");
      }

      state.testId = data.test_id;
      state.sentences = data.sentences;
      state.targetText = data.full_text;
      renderTargetText();
      el.typingInput.focus();
    } catch (err) {
      showToast(err.message || "Backend connection error.");
      el.textToType.innerHTML = `<span class="char-error">Could not reach Python backend.</span>`;
    }
  }

  function handleTypingInput() {
    const typed = el.typingInput.value;
    if (!state.hasStarted && typed.length > 0) {
      startTimer();
    }

    const target = state.targetText;
    let correct = 0;

    state.charSpans.forEach((span, i) => {
      if (i < typed.length) {
        const isMatch = typed[i] === target[i];
        span.className = isMatch ? "char-correct" : "char-error";
        if (isMatch) correct++;
      } else if (i === typed.length) {
        span.className = "char-current";
        span.scrollIntoView({ behavior: "smooth", block: "nearest" });
      } else {
        span.className = "char-pending";
      }
    });

    const acc = typed.length > 0 ? Math.round((correct / typed.length) * 100) : 100;
    const pct = target.length > 0 ? Math.min(100, Math.round((typed.length / target.length) * 100)) : 0;
    const words = typed.trim() ? typed.trim().split(/\s+/).length : 0;

    el.liveAccuracy.textContent = `${acc}%`;
    el.progressBar.style.width = `${pct}%`;
    el.liveProgressChars.textContent = `${typed.length} / ${target.length}`;
    el.inputWordCount.textContent = `${words} word${words === 1 ? "" : "s"}`;
    el.inputCharCount.textContent = `${typed.length} char${typed.length === 1 ? "" : "s"}`;

    if (typed.length >= target.length && target.length > 0) {
      el.typingStatusHint.textContent = "Ready — click Submit Test or press Ctrl+Enter";
      el.typingStatusHint.style.color = "var(--emerald)";
    }
  }

  async function submitTest() {
    if (state.isSubmitting) return;
    const typedText = el.typingInput.value;

    if (!typedText.trim()) {
      showToast("Please type something before submitting.");
      el.typingInput.focus();
      return;
    }

    state.isSubmitting = true;
    clearInterval(state.timerId);
    el.typingInput.disabled = true;
    el.btnSubmitTest.disabled = true;
    el.btnSubmitTest.textContent = "Evaluating...";

    const clientTime = Math.max(0.5, state.elapsedSeconds);

    try {
      const response = await fetch(API.submitTest, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          test_id: state.testId,
          typed_text: typedText,
          client_time_seconds: clientTime,
          original_text: state.targetText,
          mode: state.mode,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Evaluation failed.");
      }

      state.lastResults = data.results;
      renderResults(data.results);
      switchView("results");
    } catch (err) {
      showToast(err.message || "Error submitting test.");
      el.typingInput.disabled = false;
      el.btnSubmitTest.disabled = false;
    } finally {
      state.isSubmitting = false;
      el.btnSubmitTest.textContent = "Submit Test";
    }
  }

  function renderSpellingErrors(errors) {
    el.spellingErrorsContent.innerHTML = "";
    if (!errors || errors.length === 0) {
      el.spellingErrorsContent.innerHTML = `<div class="empty-spelling"><strong>Flawless!</strong> Zero word or spelling errors detected.</div>`;
      return;
    }

    const grid = document.createElement("div");
    grid.className = "spelling-grid";

    errors.forEach((err) => {
      const card = document.createElement("div");
      card.className = "spelling-item";

      const wordsRow = document.createElement("div");
      wordsRow.className = "spelling-words mono";

      if (err.expected) {
        const exp = document.createElement("span");
        exp.className = "word-expected";
        exp.textContent = err.expected;
        wordsRow.appendChild(exp);
      }
      if (err.expected && err.typed) {
        const arrow = document.createElement("span");
        arrow.textContent = "->";
        wordsRow.appendChild(arrow);
      }
      if (err.typed) {
        const typ = document.createElement("span");
        typ.className = "word-typed";
        typ.textContent = err.typed;
        wordsRow.appendChild(typ);
      }

      const desc = document.createElement("div");
      desc.className = "spelling-desc";
      desc.textContent = err.description;

      card.append(wordsRow, desc);
      grid.appendChild(card);
    });

    el.spellingErrorsContent.appendChild(grid);
  }

  function renderDiff(chunks) {
    el.diffViewerContent.innerHTML = "";
    if (!chunks || chunks.length === 0) return;

    const fragment = document.createDocumentFragment();
    chunks.forEach((chunk) => {
      const span = document.createElement("span");
      span.className = `diff-${chunk.type}`;
      if (chunk.type === "mismatch") {
        span.textContent = chunk.typed || chunk.expected;
        span.title = `Expected: "${chunk.expected}" | Typed: "${chunk.typed}"`;
      } else {
        span.textContent = chunk.text;
      }
      fragment.appendChild(span);
    });
    el.diffViewerContent.appendChild(fragment);
  }

  function renderResults(res) {
    el.resRatingPill.textContent = res.rating;
    el.resRatingPill.style.color = res.rating_color;
    el.resRatingPill.style.borderColor = res.rating_color;
    el.resModeTag.textContent = res.mode_title || MODE_META[state.mode].title;

    el.resWpm.textContent = res.wpm.toFixed(1);
    el.resGrossWpm.textContent = res.gross_wpm.toFixed(1);
    el.resCpm.textContent = Math.round(res.cpm);
    el.resAccuracy.textContent = `${res.accuracy.toFixed(1)}%`;
    el.resAccuracyDesc.textContent =
      res.accuracy >= 98 ? "Exceptional Precision" :
      res.accuracy >= 90 ? "High Accuracy" :
      res.accuracy >= 80 ? "Good Accuracy" : "Needs Focus";

    el.resTimeTaken.textContent = res.time_formatted;
    el.resTimeDetail.textContent = `Exact: ${res.time_taken.toFixed(2)}s`;

    el.resTotalChars.textContent = res.total_characters;
    el.resCorrectChars.textContent = res.correct_characters;
    el.resIncorrectChars.textContent = res.incorrect_characters;
    el.resTypedChars.textContent = res.typed_characters;
    el.resSpellingCount.textContent = res.spelling_error_count;

    renderSpellingErrors(res.spelling_errors);
    renderDiff(res.diff_chunks);
  }

  async function copyScore() {
    if (!state.lastResults) return;
    const r = state.lastResults;
    const summary =
      `CyberType (${r.mode_title}) — ${r.wpm} WPM | ${r.accuracy}% Accuracy | ${r.time_formatted} | ${r.correct_characters}/${r.total_characters} chars`;
    try {
      await navigator.clipboard.writeText(summary);
      showToast("Score copied to clipboard.");
    } catch {
      showToast("Could not copy score.");
    }
  }

  function goHome() {
    resetTimer();
    switchView("modeSelection");
  }

  function init() {
    el.brandLogo.addEventListener("click", goHome);
    el.brandLogo.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") goHome();
    });

    el.modeCards.forEach((card) => {
      const launch = () => startTest(card.dataset.mode);
      card.addEventListener("click", launch);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          launch();
        }
      });
    });

    el.typingInput.addEventListener("input", handleTypingInput);
    el.typingInput.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        submitTest();
      }
    });

    el.btnSubmitTest.addEventListener("click", submitTest);
    el.btnCancelTest.addEventListener("click", goHome);
    el.btnRestartTest.addEventListener("click", () => startTest(state.mode));
    el.btnRetest.addEventListener("click", goHome);
    el.btnRetrySame.addEventListener("click", () => startTest(state.mode));
    el.btnCopyStats.addEventListener("click", copyScore);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
