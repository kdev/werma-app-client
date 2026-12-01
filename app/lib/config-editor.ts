// Types of the config editor (GET/PUT /config), generated via `pnpm gen:api`,
// and the editable draft the settings form works on.
import type { components } from "./api";
import { numberLimits, schemas } from "./api-schema";
import type { Color, Mode } from "./signal-tower";

type Schemas = components["schemas"];
export type ConfigResponse = Schemas["ConfigResponse"];
export type ConfigView = Schemas["ConfigView"];
export type ConfigPut = Schemas["ConfigPut"];
export type GatusConfigView = Schemas["GatusConfigView"];
export type LampState = Schemas["LampState"];
export type WebhookEvent = Schemas["WebhookEvent"];
export type SimulatorFailure =
  ConfigView["signalTower"]["simulator"]["failure"];

const update = schemas.ConfigUpdate.properties;
const signalTower = update.signalTower.properties;
const simulator = signalTower.simulator.properties;
const gatus = schemas.GatusConfigUpdate.properties;
const instance = schemas.GatusInstanceUpdate.properties;
const header = schemas.GatusHeaderUpdate.properties;
const webhooks = schemas.WebhooksConfig.properties;
const webhookEvent = schemas.WebhookEvent.properties;

// The limits of PUT /config, from the server's OpenAPI document.
export const LIMITS = {
  // The server also takes 0 (any free port), which no client could find.
  port: { ...numberLimits(update.server.properties.port), min: 1 },
  signalTowerPollIntervalSeconds: numberLimits(signalTower.pollIntervalSeconds),
  failureRate: numberLimits(simulator.failureRate),
  latencyMs: numberLimits(simulator.latencyMs),
  pollIntervalSeconds: numberLimits(gatus.pollIntervalSeconds),
  requestTimeoutSeconds: numberLimits(gatus.requestTimeoutSeconds),
  manualPauseMinutes: numberLimits(gatus.manualPauseMinutes),
  minPercent: numberLimits(schemas.Threshold.properties.minPercent),
  instances: gatus.instances.maxItems,
  thresholds: gatus.thresholds.maxItems,
  headers: instance.headers.maxItems,
  nameLength: instance.name.maxLength,
  urlLength: instance.url.maxLength,
  headerNameLength: header.name.maxLength,
  headerValueLength: header.value.maxLength,
  webhookEvents: webhooks.events.maxItems,
  eventNameLength: webhookEvent.name.maxLength,
};

// The server's rule for event names, part of the webhook URL.
export const EVENT_NAME = new RegExp(webhookEvent.name.pattern);

export const FAILURE_LABELS: Record<SimulatorFailure, string> = {
  none: "Keine",
  timeout: "Keine Antwort (Timeout)",
  error: "Fehlermeldung der Ampel",
};

// Names for the paths in `fileOnly` and `pendingRestart`.
const SETTING_LABELS: Record<string, string> = {
  admin: "Admin-Passwort",
  "statusPages.gatus.allowedHosts": "Erlaubte Hosts der Statusseiten",
  "server.port": "Port",
  "signalTower.serialPort": "Serielle Schnittstelle",
  "signalTower.simulator": "Simulator",
};
export const settingLabel = (path: string) => SETTING_LABELS[path] ?? path;

export type HeaderDraft = {
  key: number;
  name: string;
  // Empty: keep the stored value (if `stored`)
  value: string;
  stored: boolean;
  fromEnv: boolean;
};

export type InstanceDraft = {
  key: number;
  // As loaded, to keep stored header values after a rename or a change of the path
  previousName?: string;
  previousUrl?: string;
  name: string;
  url: string;
  headers: HeaderDraft[];
};

export type ThresholdDraft = {
  key: number;
  minPercent: string;
  state: LampState;
};

export type WebhookDraft = {
  key: number;
  // As loaded, to tell whether the URL is already in use (unsaved changes are not)
  saved?: { name: string; token: string };
  name: string;
  token: string;
  state: LampState;
};

export type GatusDraft = {
  pollIntervalSeconds: string;
  requestTimeoutSeconds: string;
  manualPauseMinutes: string;
  instances: InstanceDraft[];
  thresholds: ThresholdDraft[];
  onError: LampState;
};

// Numbers are kept as typed, so a half-typed value does not jump around.
export type Draft = {
  server: { port: string };
  signalTower: {
    serialPort: string;
    pollIntervalSeconds: string;
    simulator: {
      failure: SimulatorFailure;
      failureRate: string;
      latencyMs: string;
      echo: boolean;
    };
  };
  // Off removes the Gatus section. Its draft is kept, so switching back on loses nothing.
  gatusEnabled: boolean;
  gatus: GatusDraft;
  webhooks: WebhookDraft[];
};

let nextKey = 0;
// Keys for React lists (crypto.randomUUID needs HTTPS in the browser).
export const newKey = () => ++nextKey;

// 32 random bytes as base64url (43 characters), as the server expects for webhook tokens.
// crypto.getRandomValues also works without HTTPS, unlike crypto.randomUUID.
export function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

// A token like "${DEPLOY_TOKEN}" is read from the environment of the server.
export const isEnvToken = (token: string) => /^\$\{\w+\}$/.test(token);

export const emptyWebhook = (): WebhookDraft => ({
  key: newKey(),
  name: "",
  token: newToken(),
  state: { red: "on" },
});

export const emptyHeader = (): HeaderDraft => ({
  key: newKey(),
  name: "",
  value: "",
  stored: false,
  fromEnv: false,
});

export const emptyInstance = (): InstanceDraft => ({
  key: newKey(),
  name: "",
  url: "",
  headers: [],
});

function toGatusDraft(config: GatusConfigView | null): GatusDraft {
  if (!config) {
    return {
      pollIntervalSeconds: "30",
      requestTimeoutSeconds: "5",
      manualPauseMinutes: "10",
      instances: [emptyInstance()],
      thresholds: [
        { key: newKey(), minPercent: "100", state: { green: "on" } },
        { key: newKey(), minPercent: "0", state: { red: "blink" } },
      ],
      onError: { red: "on" },
    };
  }
  return {
    pollIntervalSeconds: String(config.pollIntervalSeconds),
    requestTimeoutSeconds: String(config.requestTimeoutSeconds),
    manualPauseMinutes: String(config.manualPauseMinutes),
    instances: config.instances.map((instance) => ({
      key: newKey(),
      previousName: instance.name,
      previousUrl: instance.url,
      name: instance.name,
      url: instance.url,
      headers: instance.headers.map(({ name, fromEnv }) => ({
        key: newKey(),
        name,
        value: "",
        stored: true,
        fromEnv,
      })),
    })),
    thresholds: config.thresholds.map(({ minPercent, state }) => ({
      key: newKey(),
      minPercent: String(minPercent),
      state,
    })),
    onError: config.onError.state,
  };
}

export function toDraft({
  server,
  signalTower,
  statusPages,
  webhooks,
}: ConfigView): Draft {
  const { simulator } = signalTower;
  return {
    server: { port: String(server.port) },
    signalTower: {
      serialPort: signalTower.serialPort,
      pollIntervalSeconds: String(signalTower.pollIntervalSeconds),
      simulator: {
        failure: simulator.failure,
        failureRate: String(simulator.failureRate),
        latencyMs: String(simulator.latencyMs),
        echo: simulator.echo,
      },
    },
    gatusEnabled: statusPages.gatus !== null,
    gatus: toGatusDraft(statusPages.gatus),
    webhooks: webhooks.events.map(({ name, token, state }) => ({
      key: newKey(),
      saved: { name, token },
      name,
      token,
      state,
    })),
  };
}

const originOf = (url: string) => {
  try {
    return new URL(url).origin;
  } catch {
    return undefined;
  }
};

// Stored header values are only kept while the URL stays on the same server (the server checks
// this too, so a changed URL cannot carry them off to another server).
export function canKeepStored(instance: InstanceDraft) {
  if (instance.previousUrl === undefined) return false;
  if (instance.url === instance.previousUrl) return true;
  const origin = originOf(instance.url);
  return origin !== undefined && origin === originOf(instance.previousUrl);
}

// Colors set to "off" are left out, the server switches missing colors off.
function compactState(state: LampState): LampState {
  return Object.fromEntries(
    Object.entries(state).filter(([, mode]) => mode && mode !== "off"),
  ) as LampState;
}

function toGatusUpdate(gatus: GatusDraft) {
  return {
    pollIntervalSeconds: Number(gatus.pollIntervalSeconds),
    requestTimeoutSeconds: Number(gatus.requestTimeoutSeconds),
    manualPauseMinutes: Number(gatus.manualPauseMinutes),
    instances: gatus.instances.map((instance) => ({
      previousName: instance.previousName,
      name: instance.name.trim(),
      url: instance.url.trim(),
      headers: instance.headers.map(({ name, value, stored }) =>
        // An empty field keeps the stored value, a non-empty one replaces it.
        stored && value === ""
          ? { name: name.trim() }
          : { name: name.trim(), value },
      ),
    })),
    // Highest first, the last one (0 %) always matches.
    thresholds: gatus.thresholds
      .map(({ minPercent, state }) => ({
        minPercent: Number(minPercent),
        state: compactState(state),
      }))
      .sort((a, b) => b.minPercent - a.minPercent),
    onError: { state: compactState(gatus.onError) },
  };
}

export function toPut(version: string, draft: Draft): ConfigPut {
  const { simulator } = draft.signalTower;
  return {
    version,
    config: {
      server: { port: Number(draft.server.port) },
      signalTower: {
        serialPort: draft.signalTower.serialPort.trim(),
        pollIntervalSeconds: Number(draft.signalTower.pollIntervalSeconds),
        simulator: {
          failure: simulator.failure,
          failureRate: Number(simulator.failureRate),
          latencyMs: Number(simulator.latencyMs),
          echo: simulator.echo,
        },
      },
      statusPages: {
        gatus: draft.gatusEnabled ? toGatusUpdate(draft.gatus) : null,
      },
      webhooks: {
        events: draft.webhooks.map(({ name, token, state }) => ({
          name: name.trim(),
          token,
          state: compactState(state),
        })),
      },
    },
  };
}

export const modeOf = (state: LampState, color: Color): Mode =>
  state[color] ?? "off";

// "section.field" wins over "field", for names used in several sections.
const FIELD_LABELS: Record<string, string> = {
  server: "Server",
  port: "Port",
  signalTower: "Ampel",
  serialPort: "Serielle Schnittstelle",
  "signalTower.pollIntervalSeconds": "Abfrageintervall",
  simulator: "Simulator",
  failure: "Fehlerart",
  failureRate: "Fehlerquote",
  latencyMs: "Verzögerung",
  echo: "Echo",
  gatus: "Statusseiten",
  pollIntervalSeconds: "Prüfintervall",
  requestTimeoutSeconds: "Timeout",
  manualPauseMinutes: "Pause nach manueller Änderung",
  name: "Name",
  url: "URL",
  value: "Wert",
  minPercent: "Ab %",
  state: "Lampen",
  onError: "Bei Fehler",
  webhooks: "Webhooks",
  token: "Token",
};
const LIST_LABELS: Record<string, string> = {
  instances: "Instanz",
  headers: "Header",
  thresholds: "Schwelle",
  events: "Event",
};
// Only structure, no meaning for the user.
const SKIPPED = new Set(["config", "statusPages"]);

// "config.statusPages.gatus.instances.1.headers.0.value: …" → "Statusseiten › Instanz 2 › Header 1 › Wert: …"
export function describeError(message: string) {
  const match = /^([\w.]+): ([\s\S]*)$/.exec(message);
  if (!match) return message;
  const parts = match[1].split(".").filter((part) => !SKIPPED.has(part));
  const labels: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const list = LIST_LABELS[parts[i]];
    if (list && /^\d+$/.test(parts[i + 1] ?? "")) {
      labels.push(`${list} ${Number(parts[++i]) + 1}`);
    } else {
      labels.push(
        FIELD_LABELS[`${parts[i - 1]}.${parts[i]}`] ??
          FIELD_LABELS[parts[i]] ??
          parts[i],
      );
    }
  }
  return `${labels.join(" › ")}: ${match[2]}`;
}
