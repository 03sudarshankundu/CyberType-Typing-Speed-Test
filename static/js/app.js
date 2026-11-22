/**
 * CyberType – Frontend Application Logic
 * Manages mode selection, live character highlighting, timer,
 * backend communication, and result card rendering.
 */

(() => {
  "use strict";

  // --------------------------------------------------------------------------
  // Application State
  // --------------------------------------------------------------------------
  const state = {
    currentMode: "easy",
    testId: null,
    sentences: [],
    targetText: "",
    hasStartedTyping: false,
    startTime: null,
    elapsedSeconds: 0,
    timerInterval: null,
    isSubmitting: false,
    lastResults: null,
  };

  // --------------------------------------------------------------------------
  // DOM Elements
  // --------------------------------------------------------------------------
  const views = {
    modeSelection: document.getElementById("view-mode-selection"),
    typingTest: document.getElementById("view-typing-test"),
    results: document.getElementById("view-results"),
  };

  const elements = {
    // Brand
    brandLogo: document.getElementById("brand-logo"),

    // Mode Selection
    modeCards: document.querySelectorAll(".mode-card"),

    // Active Test Header
    activeModeBadge: document.getElementById("active-mode-badge"),
    activeModeName: document.getElementById("active-mode-name"),
    activeSentenceCount: document.getElementById("active-sentence-count"),
    activeModeDot: document.getElementById("active-mode-dot"),
    liveTimer: document.getElementById("live-timer"),
    liveAccuracy: document.getElementById("live-accuracy"),
    liveProgressChars: document.getElementById("live-progress-chars"),
    testProgressBar: document.getElementById("test-progress-bar"),
    btnCancelTest: document.getElementById("btn-cancel-test"),
    btnRestartTest: document.getElementById("btn-restart-test"),
    typingStatusHint: document.getElementById("typing-status-hint"),

    // Text Display & Input
    sentenceDisplayContainer: document.getElementById("sentence-display-container"),
    textToType: document.getElementById("text-to-type"),
    typingInput: document.getElementById("typing-input"),
    inputWordCount: document.getElementById("input-word-count"),
    inputCharCount: document.getElementById("input-char-count"),
    btnSubmitTest: document.getElementById("btn-submit-test"),

    // Results Card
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
    spellingErrorsSection: document.getElementById("spelling-errors-section"),
    spellingErrorsContent: document.getElementById("spelling-errors-content"),
    diffViewerContent: document.getElementById("diff-viewer-content"),

    // Result Action Buttons
    btnRetest: document.getElementById("btn-retest"),
    btnRetrySame: document.getElementById("btn-retry-same"),
    btnCopyStats: document.getElementById("btn-copy-stats"),

    // Toast Container
    toastContainer: document.getElementById("toast-container"),
  };

  // --------------------------------------------------------------------------
  // Navigation & View Switching
  // --------------------------------------------------------------------------
  function switchView(viewName) {
    Object.keys(views).forEach((key) => {
      if (key === viewName) {
        views[key].classList.remove("hidden-view");
        views[key].classList.add("active-view");
      } else {
        views[key].classList.add("hidden-view");
        views[key].classList.remove("active-view");
      }
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // --------------------------------------------------------------------------
  // Toast Notifications
  // --------------------------------------------------------------------------
  function showToast(message, type = "info") {
    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="10"></circle>
        <line x1="12" y1="16" x2="12" y2="12"></line>
        <line x1="12" y1="8" x2="12.01" y2="8"></line>
      </svg>
      <span>${message}</span>
    `;
    elements.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(10px)";
      toast.style.transition = "all 0.3s ease";
      setTimeout(() => toast.remove(), 300);
    }, 2800);
  }

  // --------------------------------------------------------------------------
  // Timer Functions
  // --------------------------------------------------------------------------
  function startTimer() {
    state.startTime = performance.now();
    state.hasStartedTyping = true;
    elements.typingStatusHint.textContent = "Test in progress... Keep typing!";
    elements.typingStatusHint.style.color = "var(--accent-emerald)";

    if (state.timerInterval) clearInterval(state.timerInterval);

    state.timerInterval = setInterval(() => {
      if (!state.startTime) return;
      const elapsedMs = performance.now() - state.startTime;
      state.elapsedSeconds = elapsedMs / 1000;
      updateTimerDisplay(state.elapsedSeconds);
    }, 100);
  }

  function stopTimer() {
    if (state.timerInterval) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
  }

  function resetTimer() {
    stopTimer();
    state.startTime = null;
    state.elapsedSeconds = 0;
    state.hasStartedTyping = false;
    updateTimerDisplay(0);
  }

  function updateTimerDisplay(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = (seconds % 60).toFixed(1);
    const formatted = `${String(mins).padStart(2, "0")}:${secs < 10 ? "0" : ""}${secs}`;
    elements.liveTimer.textContent = formatted;
  }

  // --------------------------------------------------------------------------
  // Start Test & Load Sentences
  // --------------------------------------------------------------------------
  async function startTest(mode) {
    state.currentMode = mode;
    resetTimer();
    elements.typingInput.value = "";
    elements.typingInput.disabled = false;
    elements.btnSubmitTest.disabled = false;
    elements.typingStatusHint.textContent = "Start typing below to engage timer";
    elements.typingStatusHint.style.color = "var(--accent-cyan)";
    elements.testProgressBar.style.width = "0%";
    elements.liveAccuracy.textContent = "100%";
    elements.liveProgressChars.textContent = "0 / 0";
    elements.inputWordCount.textContent = "0 words";
    elements.inputCharCount.textContent = "0 characters typed";

    // Set UI Mode Badges
    const modeTitles = {
      easy: "Easy Mode",
      medium: "Medium Mode",
      hard: "Hard Mode",
    };
    const modeSentenceCounts = {
      easy: "1 Sentence",
      medium: "5 Sentences",
      hard: "10 Sentences",
    };
    const modeColors = {
      easy: "#10b981",
      medium: "#06b6d4",
      hard: "#ec4899",
    };

    elements.activeModeName.textContent = modeTitles[mode] || "Typing Test";
    elements.activeSentenceCount.textContent = modeSentenceCounts[mode] || "";
    elements.activeModeDot.style.background = modeColors[mode] || "var(--accent-cyan)";
    elements.activeModeDot.style.boxShadow = `0 0 8px ${modeColors[mode]}`;

    // Show typing view immediately
    switchView("typingTest");

    // Fetch random sentences from Python backend
    elements.textToType.innerHTML = `<span class="char-pending">Generating fresh random sentences from Python backend...</span>`;

    try {
      const response = await fetch("/api/start-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: mode }),
      });

      if (!response.ok) {
        throw new Error(`HTTP Error: ${response.status}`);
      }

      const data = await response.json();
      if (!data.success) {
        throw new Error(data.error || "Failed to initialize test.");
      }

      state.testId = data.test_id;
      state.sentences = data.sentences;
      state.targetText = data.full_text;

      // Render sentences with character spans
      renderSentenceSpans();

      // Focus input area
      setTimeout(() => {
        elements.typingInput.focus();
      }, 50);

    } catch (err) {
      console.error("Error starting test:", err);
      showToast("Unable to start test. Please check backend connection.", "error");
      elements.textToType.innerHTML = `<span class="char-error">Error connecting to Python backend. Please ensure app.py is running.</span>`;
    }
  }

  // --------------------------------------------------------------------------
  // Render Target Text with Character Spans
  // --------------------------------------------------------------------------
  function renderSentenceSpans() {
    elements.textToType.innerHTML = "";

    let globalCharIndex = 0;
    const fragment = document.createDocumentFragment();

    state.sentences.forEach((sentence, sIdx) => {
      // If multi-sentence (medium or hard), add a small visual indicator
      if (state.sentences.length > 1) {
        const marker = document.createElement("span");
        marker.className = "sentence-marker font-mono";
        marker.textContent = `[${sIdx + 1}/${state.sentences.length}]`;
        fragment.appendChild(marker);
      }

      // Append characters of the sentence
      for (let i = 0; i < sentence.length; i++) {
        const char = sentence[i];
        const span = document.createElement("span");
        span.textContent = char;
        span.className = globalCharIndex === 0 ? "char-current" : "char-pending";
        span.dataset.index = globalCharIndex;
        fragment.appendChild(span);
        globalCharIndex++;
      }

      // Add a space between sentences if not the last sentence
      if (sIdx < state.sentences.length - 1) {
        const spaceSpan = document.createElement("span");
        spaceSpan.textContent = " ";
        spaceSpan.className = "char-pending";
        spaceSpan.dataset.index = globalCharIndex;
        fragment.appendChild(spaceSpan);
        globalCharIndex++;
      }
    });

    elements.textToType.appendChild(fragment);
    elements.liveProgressChars.textContent = `0 / ${state.targetText.length}`;
  }

  // --------------------------------------------------------------------------
  // Live Typing Handler (Character-by-Character Matching)
  // --------------------------------------------------------------------------
  function handleTypingInput() {
    const typed = elements.typingInput.value;

    // Start timer on the very first character typed
    if (!state.hasStartedTyping && typed.length > 0) {
      startTimer();
    }

    const target = state.targetText;
    const spans = elements.textToType.querySelectorAll("span[data-index]");
    let correctCount = 0;

    for (let i = 0; i < spans.length; i++) {
      const span = spans[i];
      if (i < typed.length) {
        if (typed[i] === target[i]) {
          span.className = "char-correct";
          correctCount++;
        } else {
          span.className = "char-error";
        }
      } else if (i === typed.length) {
        span.className = "char-current";
      } else {
        span.className = "char-pending";
      }
    }

    // Auto-scroll so current character cursor stays visible
    const currentSpan = elements.textToType.querySelector(".char-current");
    if (currentSpan) {
      currentSpan.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "nearest"
      });
    }

    // Update Live Accuracy
    const accuracy = typed.length > 0 
      ? Math.max(0, Math.round((correctCount / typed.length) * 100)) 
      : 100;
    elements.liveAccuracy.textContent = `${accuracy}%`;

    // Update Live Progress
    const progressPercent = Math.min(100, Math.round((typed.length / target.length) * 100));
    elements.testProgressBar.style.width = `${progressPercent}%`;
    elements.liveProgressChars.textContent = `${typed.length} / ${target.length}`;

    // Update Live Input Stats
    const wordsTyped = typed.trim() ? typed.trim().split(/\s+/).length : 0;
    elements.inputWordCount.textContent = `${wordsTyped} word${wordsTyped === 1 ? "" : "s"}`;
    elements.inputCharCount.textContent = `${typed.length} character${typed.length === 1 ? "" : "s"} typed`;

    // If completed typing all characters
    if (typed.length >= target.length && !state.isSubmitting) {
      elements.typingStatusHint.textContent = "Complete! Press Submit Test or Ctrl+Enter to finish.";
      elements.typingStatusHint.style.color = "var(--accent-emerald)";
    }
  }

  // --------------------------------------------------------------------------
  // Submit Test & Performance Calculation
  // --------------------------------------------------------------------------
  async function submitTest() {
    if (state.isSubmitting) return;

    const typedText = elements.typingInput.value;
    if (!typedText || typedText.trim().length === 0) {
      showToast("Please type something before submitting!", "warning");
      elements.typingInput.focus();
      return;
    }

    state.isSubmitting = true;
    stopTimer();

    // Disable input and button while calculating
    elements.typingInput.disabled = true;
    elements.btnSubmitTest.disabled = true;
    elements.btnSubmitTest.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="spin-icon">
        <circle cx="12" cy="12" r="10"></circle>
        <path d="M12 2a10 10 0 0 1 10 10"></path>
      </svg>
      Evaluating with Python...
    `;

    const clientTimeSeconds = Math.max(0.5, state.elapsedSeconds || (performance.now() - (state.startTime || performance.now())) / 1000);

    try {
      const response = await fetch("/api/submit-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          test_id: state.testId,
          typed_text: typedText,
          client_time_seconds: clientTimeSeconds,
          original_text: state.targetText,
          mode: state.currentMode,
        }),
      });

      if (!response.ok) {
        throw new Error(`Submission failed with status ${response.status}`);
      }

      const data = await response.json();
      if (!data.success) {
        throw new Error(data.error || "Calculation failed");
      }

      state.lastResults = data.results;
      renderResults(data.results);
      switchView("results");

    } catch (err) {
      console.error("Submission error:", err);
      showToast("Error evaluating results. Please try again.", "error");
      elements.typingInput.disabled = false;
      elements.btnSubmitTest.disabled = false;
    } finally {
      state.isSubmitting = false;
      elements.btnSubmitTest.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        Submit Test
      `;
    }
  }

  // --------------------------------------------------------------------------
  // Render Result Card & Error Breakdown
  // --------------------------------------------------------------------------
  function renderResults(res) {
    // 1. Rating Pill & Mode
    elements.resRatingPill.textContent = res.rating;
    elements.resRatingPill.style.color = res.rating_color;
    elements.resRatingPill.style.borderColor = res.rating_color;
    elements.resModeTag.textContent = res.mode_title || `${state.currentMode.toUpperCase()} Mode`;

    // 2. Main Metrics (WPM, Accuracy, Time)
    elements.resWpm.textContent = res.wpm.toFixed(1);
    elements.resGrossWpm.textContent = res.gross_wpm.toFixed(1);
    elements.resCpm.textContent = Math.round(res.cpm);
    elements.resAccuracy.textContent = `${res.accuracy.toFixed(1)}%`;

    // Accuracy description
    if (res.accuracy >= 98) {
      elements.resAccuracyDesc.textContent = "Exceptional Precision 🎯";
    } else if (res.accuracy >= 92) {
      elements.resAccuracyDesc.textContent = "Very Accurate 👍";
    } else if (res.accuracy >= 80) {
      elements.resAccuracyDesc.textContent = "Good Accuracy 💡";
    } else {
      elements.resAccuracyDesc.textContent = "Needs Accuracy Focus ⚠️";
    }

    elements.resTimeTaken.textContent = res.time_formatted;
    elements.resTimeDetail.textContent = `Precise time: ${res.time_taken.toFixed(2)}s`;

    // 3. Detailed Character Breakdown
    elements.resTotalChars.textContent = res.total_characters;
    elements.resCorrectChars.textContent = res.correct_characters;
    elements.resIncorrectChars.textContent = res.incorrect_characters;
    elements.resTypedChars.textContent = res.typed_characters;
    elements.resSpellingCount.textContent = res.spelling_error_count;

    // 4. Spelling Errors List
    renderSpellingErrors(res.spelling_errors);

    // 5. Visual Error Analysis Diff
    renderDiffViewer(res.diff_chunks);
  }

  function renderSpellingErrors(errors) {
    elements.spellingErrorsContent.innerHTML = "";

    if (!errors || errors.length === 0) {
      elements.spellingErrorsContent.innerHTML = `
        <div class="empty-spelling">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
            <polyline points="22 4 12 14.01 9 11.01"></polyline>
          </svg>
          <strong>Flawless Run!</strong> Zero word or spelling errors detected.
        </div>
      `;
      return;
    }

    const grid = document.createElement("div");
    grid.className = "spelling-grid";

    errors.forEach((err) => {
      const item = document.createElement("div");
      item.className = "spelling-item";

      let wordHtml = "";
      if (err.type === "misspelled") {
        wordHtml = `
          <div class="spelling-words">
            <span class="word-expected">${escapeHtml(err.expected)}</span>
            <span style="color: var(--text-muted);">&rarr;</span>
            <span class="word-typed">${escapeHtml(err.typed)}</span>
          </div>
        `;
      } else if (err.type === "omitted") {
        wordHtml = `
          <div class="spelling-words">
            <span class="word-expected">${escapeHtml(err.expected)}</span>
            <span style="color: #f59e0b; font-size: 0.8rem;">(Omitted)</span>
          </div>
        `;
      } else {
        wordHtml = `
          <div class="spelling-words">
            <span class="word-typed">${escapeHtml(err.typed)}</span>
            <span style="color: #38bdf8; font-size: 0.8rem;">(Extra)</span>
          </div>
        `;
      }

      item.innerHTML = `
        ${wordHtml}
        <span class="spelling-desc">${escapeHtml(err.description)}</span>
      `;
      grid.appendChild(item);
    });

    elements.spellingErrorsContent.appendChild(grid);
  }

  function renderDiffViewer(chunks) {
    elements.diffViewerContent.innerHTML = "";
    if (!chunks || chunks.length === 0) return;

    const fragment = document.createDocumentFragment();

    chunks.forEach((chunk) => {
      const span = document.createElement("span");
      if (chunk.type === "correct") {
        span.className = "diff-correct";
        span.textContent = chunk.text;
      } else if (chunk.type === "mismatch") {
        span.className = "diff-mismatch";
        span.textContent = chunk.typed || chunk.expected;
        span.title = `Expected: "${chunk.expected}" | Typed: "${chunk.typed}"`;
      } else if (chunk.type === "missing") {
        span.className = "diff-missing";
        span.textContent = chunk.text;
        span.title = `Missing character: "${chunk.text}"`;
      } else if (chunk.type === "extra") {
        span.className = "diff-extra";
        span.textContent = chunk.text;
        span.title = `Extra character: "${chunk.text}"`;
      }
      fragment.appendChild(span);
    });

    elements.diffViewerContent.appendChild(fragment);
  }

  function escapeHtml(str) {
    if (!str) return "";
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  // --------------------------------------------------------------------------
  // Copy Stats to Clipboard
  // --------------------------------------------------------------------------
  async function copyStatsToClipboard() {
    if (!state.lastResults) return;
    const r = state.lastResults;
    const text = `⚡ CyberType Typing Test Results
Difficulty: ${r.mode_title}
Speed: ${r.wpm} WPM (Gross: ${r.gross_wpm} WPM | ${Math.round(r.cpm)} CPM)
Accuracy: ${r.accuracy}%
Time: ${r.time_formatted}
Characters: ${r.correct_characters}/${r.total_characters} correct (${r.incorrect_characters} errors)
Rating: ${r.rating}`;

    try {
      await navigator.clipboard.writeText(text);
      showToast("Performance report copied to clipboard!", "success");
    } catch {
      showToast("Unable to copy to clipboard", "error");
    }
  }

  // --------------------------------------------------------------------------
  // Event Listeners Initialization
  // --------------------------------------------------------------------------
  function initEventListeners() {
    // Brand click returns to mode selection
    elements.brandLogo.addEventListener("click", () => {
      resetTimer();
      switchView("modeSelection");
    });
    elements.brandLogo.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        resetTimer();
        switchView("modeSelection");
      }
    });

    // Mode Selection Cards
    elements.modeCards.forEach((card) => {
      card.addEventListener("click", () => {
        const mode = card.dataset.mode;
        startTest(mode);
      });
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          const mode = card.dataset.mode;
          startTest(mode);
        }
      });
    });

    // Live typing input
    elements.typingInput.addEventListener("input", handleTypingInput);

    // Desktop keyboard shortcut: Ctrl+Enter or Cmd+Enter to submit
    elements.typingInput.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        submitTest();
      }
    });

    // Submit button
    elements.btnSubmitTest.addEventListener("click", submitTest);

    // Cancel Test / Change Mode
    elements.btnCancelTest.addEventListener("click", () => {
      resetTimer();
      switchView("modeSelection");
    });

    // Restart Test with new sentences in current mode
    elements.btnRestartTest.addEventListener("click", () => {
      startTest(state.currentMode);
    });

    // Result Actions
    elements.btnRetest.addEventListener("click", () => {
      resetTimer();
      switchView("modeSelection");
    });

    elements.btnRetrySame.addEventListener("click", () => {
      startTest(state.currentMode);
    });

    elements.btnCopyStats.addEventListener("click", copyStatsToClipboard);
  }

  // Initialize on DOM Ready
  document.addEventListener("DOMContentLoaded", () => {
    initEventListeners();
  });
})();
