# Ready-to-load test build

`wherewent-extension/` is a pre-built **developer build** of Wherewent. Load it straight into Chrome; you don't need Node or a build.

## Install

1. Get this folder onto your computer. Either `git clone` the repo (or `git pull` if you already have it), or download the repo as a ZIP from GitHub (**Code → Download ZIP**) and unzip it.
2. In Chrome, open `chrome://extensions`.
3. Turn on **Developer mode** (toggle, top right).
4. Click **Load unpacked** and select the `test/wherewent-extension` folder, the one that contains `manifest.json`.
5. Click the puzzle-piece icon in the toolbar and pin **Wherewent (dev)**. Click it to start onboarding.

Keep the folder where it is. Chrome loads it from disk, so the extension stops working if you delete or move it.

## Test quickly

During onboarding, or later in Dashboard → Settings, choose an idle threshold of **15 seconds (testing)**. That option only exists in this developer build. Then:

1. Start a timer from the popup and keep using the computer for a bit.
2. Take your hands off the keyboard and mouse for at least 15 seconds.
3. Move the mouse:
   - **Ask me** (the default): a notification and a small "You were away" window appear. Press Enter to resume.
   - **Auto-resume** (switch it in Settings): the timer restarts on its own and a "Resumed on …" notification appears.

The full manual checklist is in [../TESTING.md](../TESTING.md).

## Updating

After pulling a newer version, click the reload arrow on the Wherewent card in `chrome://extensions`. Your data is kept, because it lives in Chrome's storage, not in this folder.

## Rebuilding this folder

```bash
npm install
```

```bash
npm run build:test
```

Use `npm run build` (output in `dist/`) for the production build, which has no 15 s option and shows the name "Wherewent".
