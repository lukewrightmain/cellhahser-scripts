// Checks every app and runtime in this folder: node runtimes/check.ts
import { readFileSync, readdirSync } from "node:fs";

import { checkApp, checkRuntime, type Check, type RuntimeApp } from "./format.ts";

export function readFolder(kind: "apps" | "setups") {
  const folder = new URL(`./${kind}/`, import.meta.url);
  return readdirSync(folder)
    .filter((name) => name.endsWith(".json"))
    .map((name) => ({
      path: `runtimes/${kind}/${name}`,
      name: name.slice(0, -".json".length),
      value: JSON.parse(readFileSync(new URL(name, folder), "utf8")),
    }));
}

if (import.meta.main) {
  let failed = false;
  const report = (path: string, id: string, name: string, check: Check) => {
    const errors = [...check.errors];
    if (id !== name) errors.push(`The id "${id}" must be the same as the file's name`);
    for (const error of errors) console.log(`::error file=${path}::${error}`);
    if (errors.length > 0) failed = true;
  };

  const apps = readFolder("apps");
  for (const { path, name, value } of apps) report(path, value.id, name, checkApp(value));
  // Every runtime is checked again whenever an app changes, so an app can't break one.
  const setups = readFolder("setups");
  const library = apps.map((app) => app.value as RuntimeApp);
  for (const { path, name, value } of setups)
    report(path, value.id, name, checkRuntime(value, library));

  console.log(`Checked ${apps.length} apps and ${setups.length} runtimes`);
  process.exitCode = failed ? 1 : 0;
}
