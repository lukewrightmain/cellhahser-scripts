# Runtimes

A runtime says what each phone in a box does: these ten run an AI model, those ten mine. Cellhasher's **Runtimes** page
loads this folder, gives every phone the job that fits it, and installs everything.

| Folder | Holds |
|---|---|
| `setups/` | the runtimes: groups of phones, and the apps of each group |
| `apps/` | the building blocks runtimes are made of |

## Submit a runtime

In Cellhasher: **Runtimes**, **New runtime**, **Save**, then **Submit**. GitHub opens with everything filled in. After you
press the green button there, the runtime is checked and a pull request is opened. Merging it puts it in everyone's
library, without an app update.

Wallets and other personal settings are never part of a runtime. Cellhasher asks whoever sets it up.

## Add an app

A new app is one file in `apps/`. It works in every Cellhasher that has the Runtimes page, as long as it uses only the
steps below. For example, an app that comes as an APK:

```json
{
  "format": 1,
  "id": "my-app",
  "name": "My app",
  "description": "What it does.",
  "needs": { "ramGb": 6, "storageGb": 2, "android": 10 },
  "settings": [{ "key": "account", "label": "Account name", "type": "text", "personal": true }],
  "steps": [
    { "type": "apk", "package": "com.example.app", "github": "owner/repo", "file": "arm64" },
    { "type": "shell", "command": "am broadcast -a com.example.SET --es account \"$CH_ACCOUNT\"", "expect": "result=0" },
    { "type": "open", "package": "com.example.app" }
  ]
}
```

| Step | What it does |
|---|---|
| `apk` | installs `package`, unless the phone has it, from `url` or from the latest release of `github` (`file` is part of the file's name). `sha256` makes sure it is that exact file |
| `termux` | runs `script` with bash in Termux and waits for it to end. It fails when the exit code isn't 0, and the last lines are shown |
| `shell` | runs `command` over ADB. It fails on the exit code, or when `expect` isn't in the answer |
| `open` | opens `package` |

- Settings reach scripts as variables: `model` is `$CH_MODEL`. Always put them in quotes. `personal` ones are asked at
  setup and never shared. The options of a `choice` can have `needs` of their own.
- Steps run again when someone presses Retry, so each one must work a second time.
- Start a program that should keep running with `nohup program > "$HOME/program.log" 2>&1 &`.
- `needs`: `ramGb` as the phone is sold, `storageGb` free, `android` at least, `models` as starts of model numbers.

## Keep old and new versions working

- Don't rename or remove an app, a setting or a choice that a runtime uses. The check fails if you do, because it goes
  through every runtime. People also have runtimes of their own that the check can't see.
- A new kind of step, need or setting needs a Cellhasher that knows it. Older versions show "Needs a newer Cellhasher"
  for the files that use it, and leave the phones alone. `format` stays at 1 unless an existing word changes its meaning.
- `format.ts` is a copy of `src/pages/runtimes/format.ts` in the app. Change them together.

Check everything with `node runtimes/check.ts` (Node 24).
