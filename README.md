# JW Study Companion

Offline-first study desk for daily scripture, outlines, notes, and a local vault. The page is static HTML, CSS, and JavaScript. It does not use a hosted frontend platform.

The Android project in `app/` remains the native reader shell. The desk you open in a browser is the repository root.

## Windows 11, no console window

Double-click `launch.vbs`, or run:

```powershell
wscript.exe .\launch.vbs
```

That starts a hidden PowerShell process, frees only port 4173, listens on `127.0.0.1:4173`, and opens the browser at `http://127.0.0.1:4173`. A log is written to `%LOCALAPPDATA%\JW-Study-Companion\launch.log` when something fails. No other local port is queried or stopped.

## Live gate

With the desk already listening:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tests\verify-smoke.ps1
```

## Study engines

- Auto tries local Ollama `qwen3.5:9b` at `http://127.0.0.1:11434`, then Hermes at `http://127.0.0.1:8642`, then a deterministic offline outline.
- Outlines stream into the page and finish with a three-bullet Enhancement Delta.
- Notes, outlines, bookmarks, and display preferences are stored in IndexedDB and can be exported or restored as JSON or Markdown.
- Font scale runs from 90% to 160%. High Contrast switches the desk to black on white.
- Layout is one column on a narrow cover (about 340–390px), two panes when unfolded, and three columns on a desktop.

## Keyboard

`Alt+−` / `Alt++` scale, `Alt+H` contrast, `Alt+1` outline drawer, `Alt+2` notes, `Alt+3` vault, `Ctrl+Enter` outline, `Esc` stop, `Alt+R` retry, `Alt+S` save.
