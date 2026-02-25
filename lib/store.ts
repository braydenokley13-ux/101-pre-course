import { promises as fs } from "node:fs";
import path from "node:path";

import { DataStore } from "@/lib/types";

const ENV_STORE_FILE = process.env.BOW_STORE_FILE?.trim();
const DEFAULT_STORE_FILE = process.env.VERCEL
  ? path.join("/tmp", "bow-sports-capital-store.json")
  : path.join(process.cwd(), "data", "store.json");
const STORE_FILE = ENV_STORE_FILE || DEFAULT_STORE_FILE;
const STORE_MODE = process.env.BOW_STORE_MODE?.trim().toLowerCase() === "memory" ? "memory" : "file";

const EMPTY_STORE: DataStore = {
  sessions: [],
  teams: [],
  students: [],
  votes: [],
  missionProgress: [],
  catalogAttempts: [],
  finalSubmissions: []
};

let cache: DataStore | null = null;
let mutationQueue: Promise<void> = Promise.resolve();
let usingMemoryFallback = STORE_MODE === "memory";
let memoryFallbackReason = usingMemoryFallback ? "BOW_STORE_MODE=memory" : null;

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

async function ensureStoreFile(): Promise<void> {
  if (usingMemoryFallback) {
    return;
  }

  await fs.mkdir(path.dirname(STORE_FILE), { recursive: true });
  try {
    await fs.access(STORE_FILE);
  } catch {
    await fs.writeFile(STORE_FILE, JSON.stringify(EMPTY_STORE, null, 2), "utf8");
  }
}

function switchToMemoryFallback(reason: string): void {
  usingMemoryFallback = true;
  memoryFallbackReason = reason;
}

async function loadStoreFromDisk(): Promise<DataStore> {
  if (usingMemoryFallback) {
    return clone(cache ?? EMPTY_STORE);
  }

  await ensureStoreFile();
  let raw = "";
  try {
    raw = await fs.readFile(STORE_FILE, "utf8");
  } catch {
    switchToMemoryFallback(`Cannot read store file at ${STORE_FILE}.`);
    return clone(cache ?? EMPTY_STORE);
  }

  try {
    const parsed = JSON.parse(raw) as DataStore;
    return {
      sessions: parsed.sessions ?? [],
      teams: parsed.teams ?? [],
      students: parsed.students ?? [],
      votes: parsed.votes ?? [],
      missionProgress: parsed.missionProgress ?? [],
      catalogAttempts: parsed.catalogAttempts ?? [],
      finalSubmissions: parsed.finalSubmissions ?? []
    };
  } catch {
    switchToMemoryFallback(`Invalid JSON in store file at ${STORE_FILE}.`);
    return clone(EMPTY_STORE);
  }
}

async function saveStoreToDisk(store: DataStore): Promise<void> {
  cache = clone(store);

  if (usingMemoryFallback) {
    return;
  }

  try {
    await fs.writeFile(STORE_FILE, JSON.stringify(store, null, 2), "utf8");
  } catch {
    switchToMemoryFallback(`Cannot write store file at ${STORE_FILE}.`);
  }
}

export async function readStore(): Promise<DataStore> {
  if (!cache) {
    cache = await loadStoreFromDisk();
  }

  return clone(cache);
}

export async function withStore<T>(mutator: (store: DataStore) => Promise<T> | T): Promise<T> {
  let result: T | undefined;

  const run = async (): Promise<void> => {
    const store = await readStore();
    result = await mutator(store);
    await saveStoreToDisk(store);
  };

  mutationQueue = mutationQueue.then(run, run);
  await mutationQueue;

  return result as T;
}

export function getStoreRuntimeInfo(): {
  mode: "file" | "memory";
  storeFilePath: string;
  reason: string | null;
} {
  return {
    mode: usingMemoryFallback ? "memory" : "file",
    storeFilePath: STORE_FILE,
    reason: memoryFallbackReason
  };
}
