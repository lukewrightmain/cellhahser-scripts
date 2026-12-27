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
| `apk` | installs `package`, unless the phone has it, from `url` or from the latest release of `github` (`file` is part of the file's name). `sha256` makes sure it is that exact file. `bundled` instead of a link: one of our own apps that come with Cellhasher, such as `cellhasher-ai`, always installed in the version that fits |
| `termux` | runs `script` with bash in Termux and waits for it to end. It fails when the exit code isn't 0, and the last lines are shown |
| `shell` | runs `command` over ADB. It fails on the exit code, or when `expect` isn't in the answer. With `until` it runs again every few seconds until that is in the answer, and shows the answers meanwhile |
| `open` | opens `package` |

- Settings reach scripts as variables: `model` is `$CH_MODEL`. Always put them in quotes. `personal` ones are asked at
  setup and never shared. The options of a `choice` can have `needs` of their own.
- Steps run again when someone presses Retry, so each one must work a second time.
- During a setup over USB, `$https_proxy` leads through the computer, which is faster than twenty phones on one WiFi. Most
  programs use it by themselves. It closes afterwards, so `unset https_proxy` before you start a program that stays.
- Start a program that should keep running with `nohup program > "$HOME/program.log" 2>&1 &`.
- `needs`: `ramGb` as the phone is sold, `storageGb` free, `android` at least, `models` as starts of model numbers.

## Make an AI team

A group with a `role` becomes part of the runtime's AI team. People ask the team on the Runtimes page, or from Claude
Code, Codex or Hermes. The orchestrator, which is Cellhasher or one phone of the box, gives each task to the phones whose
role fits.

```json
{
  "name": "Contract reader",
  "phones": 3,
  "apps": [{ "app": "ai-model", "settings": { "model": "qwen3.5:4b" } }],
  "role": {
    "about": "Finds duties, dates and money in contracts",
    "instructions": "You read contracts. For each point give the clause number and a short quote."
  }
}
```

- `about` is what others choose the role by. `instructions` tell the model how to do its job.
- `"lead": true` is for one group at most: the planner, which splits tasks up and sums up the answers.
- `"sees": true` if its model can look at pictures. `"thinks": true` lets it think first, which is better and much slower.
- The group needs exactly one app with `chat`, which says on which `port` its model answers (Ollama's API) and which
  setting holds the `model`.

## Keep old and new versions working

- Don't rename or remove an app, a setting or a choice that a runtime uses. The check fails if you do, because it goes
  through every runtime. People also have runtimes of their own that the check can't see.
- A new kind of step, need or setting needs a Cellhasher that knows it. Older versions show "Needs a newer Cellhasher"
  for the files that use it, and leave the phones alone. `format` stays at 1 unless an existing word changes its meaning.
- `format.ts` is a copy of `src/pages/runtimes/format.ts` in the app. Change them together.

Check everything with `node runtimes/check.ts` (Node 24).
