import type { ProfileEntry, ProfileEntryInput, ProfilerListener, ProfilerStore } from "./types";

export interface CreateProfilerStoreOptions {
  /** Tutulacak en fazla kayit sayisi. Varsayilan: 50 */
  maxEntries?: number;
}

let idCounter = 0;

export const createProfileId = () => {
  idCounter += 1;
  return `${Date.now().toString(36)}-${idCounter.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
};

export function createProfilerStore(options: CreateProfilerStoreOptions = {}): ProfilerStore {
  const maxEntries = Math.max(1, options.maxEntries ?? 50);
  let entries: readonly ProfileEntry[] = [];
  const listeners = new Set<ProfilerListener>();

  const emit = () => {
    listeners.forEach((listener) => listener());
  };

  return {
    maxEntries,
    getEntries: () => entries,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    add(input: ProfileEntryInput) {
      const entry: ProfileEntry = {
        ...input,
        id: input.id ?? createProfileId(),
        timestamp: input.timestamp ?? Date.now(),
      };
      entries = [entry, ...entries].slice(0, maxEntries);
      emit();
      return entry.id;
    },
    update(id, patch) {
      let changed = false;
      const next = entries.map((entry) => {
        if (entry.id !== id) return entry;
        changed = true;
        return { ...entry, ...patch, id: entry.id };
      });
      if (!changed) return;
      entries = next;
      emit();
    },
    clear() {
      if (entries.length === 0) return;
      entries = [];
      emit();
    },
  };
}

/** Tum giris noktalarinin (axios, fetch, React) ortak kullandigi varsayilan store */
export const defaultProfilerStore: ProfilerStore = createProfilerStore();
