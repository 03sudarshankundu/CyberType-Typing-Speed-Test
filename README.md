# ⚡ CyberType – Python-Powered Typing Speed Test

A minimalist, modern, and responsive **Typing Speed Test Web Application** built with a **Python (Flask)** backend and a clean, tech-themed responsive frontend.

---

## 🌟 Features

- **3 Dynamic Difficulty Modes:**
  - 🟢 **Easy Mode:** 1 random everyday sentence with simple punctuation. Ideal for beginners and warm-ups.
  - 🔵 **Medium Mode:** 5 random sentences packed with numbers (0–9), dates, percentages, and punctuation.
  - 🔴 **Hard Mode:** 10 random sentences featuring code snippets, shell commands, and special characters (`@`, `#`, `$`, `%`, `&`, `*`, `{}`, `[]`, `=`).
- **Dynamic Random Sentence Generator:**
  - Rich collection of pre-defined sentences categorized by difficulty in `sentences.json`.
  - Non-repeating selection algorithm in Python ensures fresh sentences on every test or retest.
- **Python Backend Evaluation:**
  - Standard **WPM (Words Per Minute)** calculation (Net WPM & Gross WPM).
  - Accurate **Accuracy Percentage** calculated with character alignment.
  - **Characters Per Minute (CPM)** and elapsed time tracking.
- **Comprehensive Error Breakdown:**
  - **Spelling Mistakes:** Identifies words that were misspelled, omitted, or extra.
  - **Visual Error Diff:** Side-by-side / character-level color diff highlighting exact matches, mistakes, missing characters, and insertions.
- **Clean Tech-Themed Minimalist UI:**
  - Futuristic dark grid aesthetic with subtle glows and sleek typography (`JetBrains Mono` & `Inter`).
  - Live character-by-character coloring while typing (green for correct, red underline for errors, pulsating cursor).
  - Real-time timer, progress bar, and accuracy counter.
- **100% Responsive Design:**
  - Works seamlessly on mobile phones (Android, iOS), tablets, laptops, and desktop computers.
  - Dedicated virtual and physical keyboard support with auto-focus and auto-scroll.
- **Retest & Retry:**
  - 1-click **Retest** to return to mode selection.
  - 1-click **Try Same Mode Again** to instantly get new sentences in the current difficulty.
  - **Copy Score** button to share results with friends.

---

## 📁 Project Structure

```
c:\Typing Speed Check\
│
├── app.py                  # Flask web application & API routing
├── evaluator.py            # Python evaluation engine (WPM, CPM, diff, errors)
├── sentences.json          # Curated database of sentences for Easy, Medium, Hard
├── requirements.txt        # Python package dependencies
├── README.md               # Documentation and setup instructions
│
├── templates/
│   └── index.html          # Semantic HTML5 single-page application
│
├── static/
│   ├── css/
│   │   └── style.css       # Tech-themed, responsive modern CSS
│   └── js/
│       └── app.js          # Interactive frontend logic & API client
│
└── tests/
    ├── test_api.py         # Flask API route tests
    └── test_evaluator.py   # Unit tests for scoring & error detection
```

---

## 🚀 Getting Started

### 1. Prerequisites
- Python 3.8+ installed on your computer.

### 2. Install Dependencies
Open your terminal or command prompt in the project folder and run:
```bash
pip install -r requirements.txt
```

### 3. Run the Application
Start the Flask server:
```bash
python app.py
```

### 4. Open in Your Browser
Visit:
```
http://127.0.0.1:5000
```
Or open the local network link on your mobile phone connected to the same Wi-Fi!

---

## 🧪 Running Automated Tests

To run the unit tests and API test suite:
```bash
python -m unittest discover tests
```

---

## 💡 How Scoring Works (Python Engine)

- **Net WPM:** Standard metric: `( (Correct Characters / 5) - (Incorrect Characters / 5) ) / Time in Minutes`.
- **Gross WPM:** `( Total Typed Characters / 5 ) / Time in Minutes`.
- **CPM:** Characters typed per minute.
- **Accuracy:** `( Correct Characters / Max(Total Target Chars, Total Typed Chars) ) * 100%`.
- **Sequence Matching:** Python's built-in `difflib.SequenceMatcher` aligns substrings so dropping a single character doesn't invalidate the rest of the sentence.

---

## 📱 Mobile & Desktop Compatibility
- Touch-friendly controls with responsive breakpoints.
- Safe font sizes preventing unintended browser zooming on iOS/Android virtual keyboards.
- Keyboard shortcut on desktop: Press `Ctrl + Enter` (or `Cmd + Enter`) to instantly submit.
