/**
 * The runtime file format: what a runtime and an app are, and whether a file is a valid one.
 *
 * The library (folder `runtimes` of the scripts repo) checks submissions with a copy of this file,
 * run by Node without a build. So it imports nothing, and both copies must stay the same.
 *
 * How things that don't exist yet stay safe:
 * - A new app is a new file in the library, made of the steps below. It needs no Cellhasher update.
 * - Anything a file asks for that this version doesn't know (a format, step, need or setting type)
 *   makes the file `newer`, never half-understood. Cellhasher then says that it needs an update
 *   instead of setting up part of a phone.
 * - So `FORMAT` only goes up when an existing word changes its meaning. New words need no new number.
 */
export const FORMAT = 1;

/** Our own phone apps that come with Cellhasher, by the name of their file. */
export const BUNDLED = ["cellhasher-ai"];

/** What a phone must have. */
export interface Needs {
  /** The size it is sold as, such as 8. Phones report a little less. */
  ramGb?: number;
  /** Free space, checked on the phone just before it is set up. */
  storageGb?: number;
  /** Oldest Android version. */
  android?: number;
  /** Model numbers or the start of them, such as "SM-F926" for every Fold 3. Any one is enough. */
  models?: string[];
}

export interface AppSetting {
  /** Scripts read it as the variable CH_<KEY>, so "model" is $CH_MODEL. */
  key: string;
  label: string;
  type: "text" | "choice";
  help?: string;
  default?: string;
  optional?: boolean;
  /** Belongs to the person who sets it up, such as a wallet. Asked then, and never shared. */
  personal?: boolean;
  options?: { value: string; label: string; needs?: Needs }[];
}

export type Step =
  /**
   * Installs an app, unless the phone has it. From a link, or from a GitHub repo's latest release.
   * Or from Cellhasher itself: then always, so that the phone gets the version that fits.
   */
  | {
      type: "apk";
      package: string;
      url?: string;
      github?: string;
      /** Part of the file's name, for a release with several APKs. */
      file?: string;
      sha256?: string;
      /** One of BUNDLED. */
      bundled?: string;
    }
  /** Runs a bash script in Termux and waits until it ends. Termux is installed when it is missing. */
  | { type: "termux"; script: string }
  /**
   * Runs a command over ADB. It fails on an exit code, or if `expect` isn't in the answer. With
   * `until` it runs again every few seconds until that is in the answer, and shows the answers.
   */
  | { type: "shell"; command: string; expect?: string; until?: string }
  /** Opens an app. */
  | { type: "open"; package: string };

export interface RuntimeApp {
  format: number;
  id: string;
  name: string;
  description: string;
  category?: string;
  needs?: Needs;
  settings?: AppSetting[];
  steps: Step[];
  /** It runs an AI model that a team can use, over Ollama's API on this port of the phone. */
  chat?: {
    port: number;
    /** The key of the setting that holds the model's name. */
    model: string;
  };
}

export interface GroupApp {
  /** An app from the library, or one of the runtime's own. */
  app: string;
  settings?: Record<string, string>;
}

/** What a group does in the runtime's AI team. The group's name is the role's name. */
export interface Role {
  /** What to ask it for, in a sentence. The planner and people's own AI apps choose by it. */
  about: string;
  /** Tells the model how to do its job. */
  instructions: string;
  /** The planner: chooses who does what, and sums up the answers. */
  lead?: boolean;
  /** Its model can look at pictures. */
  sees?: boolean;
  /** Its model thinks before it answers. */
  thinks?: boolean;
}

export interface RuntimeGroup {
  name: string;
  /** How many phones, or "rest" for every phone that no other group takes. */
  phones: number | "rest";
  needs?: Needs;
  apps: GroupApp[];
  role?: Role;
}

export interface Runtime {
  format: number;
  id: string;
  name: string;
  description: string;
  author?: string;
  groups: RuntimeGroup[];
  /** Apps that only this runtime has. */
  apps?: RuntimeApp[];
}

export interface Check {
  /** The file asks for something this version of Cellhasher doesn't know. */
  newer: boolean;
  errors: string[];
}

type Json = Record<string, unknown>;

const NEED_KEYS = ["ramGb", "storageGb", "android", "models"];
const SETTING_KEYS = ["key", "label", "type", "help", "default", "optional", "personal", "options"];
const STEP_KEYS: Record<string, string[]> = {
  apk: ["package", "url", "github", "file", "sha256", "bundled"],
  termux: ["script"],
  shell: ["command", "expect", "until"],
  open: ["package"],
};
const APP_KEYS = [
  "format",
  "id",
  "name",
  "description",
  "category",
  "needs",
  "settings",
  "steps",
  "chat",
];
const RUNTIME_KEYS = ["format", "id", "name", "description", "author", "groups", "apps"];
const GROUP_KEYS = ["name", "phones", "needs", "apps", "role"];
const ROLE_FLAGS = ["lead", "sees", "thinks"];

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string =>
  typeof value === "string" && value.trim() !== "";
const isId = (value: unknown) =>
  typeof value === "string" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);
const isPackage = (value: unknown) =>
  typeof value === "string" && /^[A-Za-z]\w*(\.[A-Za-z]\w*)+$/.test(value);

class Checker implements Check {
  newer = false;
  errors: string[] = [];

  require(ok: boolean, message: string) {
    if (!ok) this.errors.push(message);
    return ok;
  }

  /** Words this version doesn't know may matter, so they are never skipped in silence. */
  known(value: Json, keys: string[], where: string) {
    for (const key of Object.keys(value)) {
      if (!keys.includes(key)) this.unknown(`${where}: "${key}"`);
    }
  }

  unknown(what: string) {
    this.newer = true;
    this.errors.push(`${what} is not known to this version of Cellhasher`);
  }

  head(value: Json, where: string) {
    if (typeof value.format === "number" && value.format > FORMAT) {
      this.unknown(`${where}: format ${value.format}`);
      return false;
    }
    this.require(value.format === FORMAT, `${where}: "format" must be ${FORMAT}`);
    this.require(isId(value.id), `${where}: "id" must be small letters, digits and dashes`);
    this.require(isText(value.name), `${where}: "name" is missing`);
    this.require(typeof value.description === "string", `${where}: "description" is missing`);
    return true;
  }

  needs(value: unknown, where: string) {
    if (value === undefined) return;
    if (!isObject(value)) return void this.require(false, `${where}: "needs" must be an object`);
    this.known(value, NEED_KEYS, `${where}, needs`);
    for (const key of ["ramGb", "storageGb", "android"]) {
      const amount = value[key];
      this.require(
        amount === undefined || (typeof amount === "number" && amount > 0),
        `${where}: "${key}" must be a number above 0`,
      );
    }
    const models = value.models;
    this.require(
      models === undefined || (Array.isArray(models) && models.every(isText)),
      `${where}: "models" must be a list of model numbers`,
    );
  }

  setting(value: unknown, where: string) {
    if (!isObject(value)) return void this.require(false, `${where}: a setting must be an object`);
    this.known(value, SETTING_KEYS, `${where}, setting`);
    this.require(
      typeof value.key === "string" && /^[a-z][a-z0-9_]*$/.test(value.key),
      `${where}: a setting's "key" must be small letters, digits and underscores`,
    );
    this.require(isText(value.label), `${where}: setting "${value.key}" has no label`);
    if (value.type === "choice") {
      const options = value.options;
      if (
        !this.require(
          Array.isArray(options) &&
            options.length > 0 &&
            options.every((o) => isObject(o) && isText(o.value) && isText(o.label)),
          `${where}: setting "${value.key}" needs options with a value and a label`,
        )
      )
        return;
      for (const option of options as Json[]) {
        this.known(option, ["value", "label", "needs"], `${where}, option "${option.label}"`);
        this.needs(option.needs, `${where}, option "${option.label}"`);
      }
    } else if (value.type !== "text") {
      this.unknown(`${where}: setting type "${value.type}"`);
    }
  }

  step(value: unknown, where: string) {
    if (!isObject(value) || typeof value.type !== "string")
      return void this.require(false, `${where}: a step must have a "type"`);
    if (!Object.keys(STEP_KEYS).includes(value.type))
      return this.unknown(`${where}: step "${value.type}"`);
    this.known(value, ["type", ...STEP_KEYS[value.type]], `${where}, step "${value.type}"`);
    if (value.type === "termux") {
      this.require(isText(value.script), `${where}: a Termux step has no script`);
    } else if (value.type === "shell") {
      this.require(isText(value.command), `${where}: a shell step has no command`);
      for (const key of ["expect", "until"])
        this.require(
          value[key] === undefined || isText(value[key]),
          `${where}: "${key}" must be text`,
        );
    } else {
      this.require(isPackage(value.package), `${where}: "package" must be like com.example.app`);
    }
    if (value.type === "apk" && value.bundled !== undefined) {
      if (!BUNDLED.includes(String(value.bundled)))
        this.unknown(`${where}: app "${value.bundled}"`);
      this.require(
        ["url", "github", "file", "sha256"].every((key) => value[key] === undefined),
        `${where}: an app that comes with Cellhasher needs no link`,
      );
    } else if (value.type === "apk") {
      const hasUrl = typeof value.url === "string" && /^https:\/\/[^\s/]+\/\S+$/.test(value.url);
      const hasRepo = typeof value.github === "string" && /^[\w.-]+\/[\w.-]+$/.test(value.github);
      this.require(
        hasUrl !== hasRepo && (value.url === undefined || value.github === undefined),
        `${where}: an APK needs either an https link or a GitHub repo like owner/name`,
      );
      this.require(
        value.file === undefined || (hasRepo && isText(value.file)),
        `${where}: "file" only goes with a GitHub repo`,
      );
      this.require(
        value.sha256 === undefined || /^[0-9a-f]{64}$/.test(String(value.sha256)),
        `${where}: "sha256" must be 64 small hex digits`,
      );
    }
  }

  app(value: unknown, name: string) {
    if (!isObject(value)) return void this.require(false, `${name} is not an app`);
    const where = isText(value.name) ? value.name : name;
    if (!this.head(value, where)) return;
    this.known(value, APP_KEYS, where);
    this.needs(value.needs, where);
    if (value.settings !== undefined) {
      if (this.require(Array.isArray(value.settings), `${where}: "settings" must be a list`)) {
        const settings = value.settings as Json[];
        for (const setting of settings) this.setting(setting, where);
        const keys = settings.map((s) => s?.key);
        this.require(new Set(keys).size === keys.length, `${where}: two settings share a key`);
      }
    }
    if (
      this.require(
        Array.isArray(value.steps) && value.steps.length > 0,
        `${where}: there are no steps`,
      )
    ) {
      for (const step of value.steps as unknown[]) this.step(step, where);
    }
    const { chat } = value;
    if (chat === undefined) return;
    if (!isObject(chat)) return void this.require(false, `${where}: "chat" must be an object`);
    this.known(chat, ["port", "model"], `${where}, chat`);
    this.require(
      Number.isInteger(chat.port) && (chat.port as number) > 0 && (chat.port as number) < 65536,
      `${where}: "chat" needs a port`,
    );
    this.require(
      Array.isArray(value.settings) &&
        value.settings.some((s) => isObject(s) && s.key === chat.model),
      `${where}: "chat" must name the setting that holds the model`,
    );
  }

  role(value: unknown, where: string) {
    if (!isObject(value)) return void this.require(false, `${where}: "role" must be an object`);
    this.known(value, ["about", "instructions", ...ROLE_FLAGS], `${where}, role`);
    this.require(isText(value.about), `${where}: the role doesn't say what it is for`);
    this.require(isText(value.instructions), `${where}: the role has no instructions`);
    for (const flag of ROLE_FLAGS)
      this.require(
        value[flag] === undefined || typeof value[flag] === "boolean",
        `${where}: "${flag}" must be true or false`,
      );
  }
}

export function checkApp(value: unknown): Check {
  const checker = new Checker();
  checker.app(value, "This file");
  return { newer: checker.newer, errors: checker.errors };
}

/** `library` are the apps a runtime may use besides its own. */
export function checkRuntime(value: unknown, library: RuntimeApp[]): Check {
  const checker = new Checker();
  const result = () => ({ newer: checker.newer, errors: checker.errors });
  if (!isObject(value)) {
    checker.require(false, "This file is not a runtime");
    return result();
  }
  if (!checker.head(value, "Runtime")) return result();
  checker.known(value, RUNTIME_KEYS, "Runtime");
  checker.require(
    value.author === undefined || typeof value.author === "string",
    `Runtime: "author" must be text`,
  );

  const own = value.apps ?? [];
  if (!checker.require(Array.isArray(own), `Runtime: "apps" must be a list`)) return result();
  for (const app of own as unknown[]) checker.app(app, "An app of this runtime");
  if (
    !checker.require(
      Array.isArray(value.groups) && value.groups.length > 0,
      "Runtime: there are no phone groups",
    ) ||
    checker.errors.length > 0
  )
    return result();

  const apps = new Map(library.map((app) => [app.id, app]));
  for (const app of own as RuntimeApp[]) {
    checker.require(!apps.has(app.id), `The app id "${app.id}" is used twice`);
    apps.set(app.id, app);
  }

  const groups = value.groups as unknown[];
  groups.forEach((group, i) => {
    if (!isObject(group)) return void checker.require(false, `Group ${i + 1} is not a group`);
    const where = isText(group.name) ? `Group "${group.name}"` : `Group ${i + 1}`;
    checker.require(isText(group.name), `${where} has no name`);
    checker.known(group, GROUP_KEYS, where);
    checker.needs(group.needs, where);
    checker.require(
      group.phones === "rest" || (Number.isInteger(group.phones) && (group.phones as number) > 0),
      `${where}: "phones" must be a whole number above 0, or "rest"`,
    );
    if (
      !checker.require(Array.isArray(group.apps) && group.apps.length > 0, `${where} has no apps`)
    )
      return;
    for (const use of group.apps as unknown[]) {
      if (!isObject(use) || !isText(use.app)) {
        checker.require(false, `${where}: an app is not named`);
        continue;
      }
      checker.known(use, ["app", "settings"], where);
      const app = apps.get(use.app);
      if (!app) {
        checker.require(false, `${where}: there is no app "${use.app}"`);
        continue;
      }
      if (use.settings !== undefined && !isObject(use.settings)) {
        checker.require(false, `${where}: the settings of ${app.name} must be an object`);
        continue;
      }
      checkChosen(checker, app, use.settings ?? {}, where);
    }
    if (group.role === undefined) return;
    checker.role(group.role, where);
    const models = (group.apps as GroupApp[]).filter((use) => apps.get(use?.app)?.chat);
    checker.require(models.length === 1, `${where}: a role needs exactly one app with an AI model`);
  });
  const team = groups.filter((g): g is Json => isObject(g) && isObject(g.role));
  checker.require(
    new Set(team.map((g) => String(g.name).toLowerCase())).size === team.length,
    "Two roles have the same name",
  );
  checker.require(
    team.filter((g) => (g.role as Json).lead === true).length <= 1,
    "Only one role can be the planner",
  );
  checker.require(
    groups.filter((g) => isObject(g) && g.phones === "rest").length <= 1,
    "Only one group can take the rest of the phones",
  );
  return result();
}

function checkChosen(checker: Checker, app: RuntimeApp, chosen: Json, where: string) {
  const settings = app.settings ?? [];
  for (const key of Object.keys(chosen)) {
    checker.require(
      settings.some((s) => s.key === key),
      `${where}: ${app.name} has no setting "${key}"`,
    );
  }
  for (const setting of settings) {
    const value = chosen[setting.key];
    if (setting.personal) {
      checker.require(
        value === undefined,
        `${where}: "${setting.label}" is personal, so it can't be part of a runtime`,
      );
    } else if (value === undefined || value === "") {
      checker.require(
        setting.optional === true || setting.default !== undefined,
        `${where}: ${app.name} needs "${setting.label}"`,
      );
    } else {
      checker.require(typeof value === "string", `${where}: "${setting.label}" must be text`);
      if (setting.type === "choice")
        checker.require(
          (setting.options ?? []).some((o) => o.value === value),
          `${where}: "${String(value)}" is not a choice for "${setting.label}"`,
        );
    }
  }
}
