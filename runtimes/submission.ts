// Turns a submitted issue (ISSUE_BODY, ISSUE_AUTHOR) into a file in setups/. Prints the text for the
// pull request, or, with exit code 1, what is wrong. The issue is untrusted: it is only ever data.
import { existsSync, writeFileSync } from "node:fs";

import { readFolder } from "./check.ts";
import { checkRuntime, type Runtime, type RuntimeApp } from "./format.ts";

function read(body: string): Runtime {
  const text = /```(?:json)?\s*\n([\s\S]*?)\n```/.exec(body)?.[1];
  if (!text) throw new Error("There is no runtime in this issue. Submit it again from Cellhasher.");
  let runtime: Runtime;
  try {
    runtime = JSON.parse(text);
  } catch {
    throw new Error("The runtime is cut off or damaged. Submit it again from Cellhasher.");
  }
  const library = readFolder("apps").map((app) => app.value as RuntimeApp);
  const { errors } = checkRuntime(runtime, library);
  if (errors.length > 0) throw new Error(errors.map((e) => `- ${e}`).join("\n"));
  return runtime;
}

try {
  const runtime = read((process.env.ISSUE_BODY ?? "").replaceAll("\r\n", "\n"));
  runtime.author ??= process.env.ISSUE_AUTHOR;
  // The check allows only small letters, digits and dashes in an id, so this stays in the folder.
  const file = new URL(`./setups/${runtime.id}.json`, import.meta.url);
  if (existsSync(file))
    throw new Error(`There is already a runtime called "${runtime.id}". Pick another name.`);
  writeFileSync(file, `${JSON.stringify(runtime, null, 2)}\n`);

  console.log(`Adds \`runtimes/setups/${runtime.id}.json\`. The format is checked.`);
  if (runtime.apps?.length) {
    console.log(
      "\n**It brings its own downloads or scripts, which run on people's phones. Read them before merging.**",
    );
  }
} catch (err) {
  console.log((err as Error).message);
  process.exitCode = 1;
}
