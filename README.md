# CyberType — Python Typing Speed Test

A clean, minimalist, and responsive **Typing Speed Test Website** with separated **Python (Flask) backend** and **HTML/CSS/JS frontend** folders.

## Project Structure

```
Typing Speed Check/
├── .vscode/
│   ├── launch.json           # Press F5 in VS Code to run immediately
│   └── settings.json         # Uses .venv Python interpreter
├── backend/
│   ├── app.py                # Flask server & REST API (/api/modes, /api/start-test, /api/submit-test)
│   ├── evaluator.py          # Python scoring engine (WPM, CPM, accuracy, spelling errors, diff)
│   └── sentences.json        # Sentence database for Easy, Medium, and Hard modes
├── frontend/
│   ├── index.html            # Minimalist responsive UI
│   └── static/
│       ├── css/style.css     # IBM Plex Sans & IBM Plex Mono tech styling
│       └── js/app.js         # Client logic & API communication
└── requirements.txt
```

## Run in VS Code

1. Open the **`Typing Speed Check`** folder in VS Code.
2. Press **`F5`** (*Run CyberType (Flask)*), **OR** run in the VS Code Terminal:
   ```powershell
   .venv\Scripts\python.exe backend/app.py
   ```
3. Open `http://127.0.0.1:5000` in your browser.
