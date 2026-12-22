/**
 * Dialogue avec le petit serveur PHP (public/api/data.php) qui garde les données
 * dans un dossier privé de l'hébergement, à l'abri des mises à jour du site.
 */
import { AppData } from './types';

const API = `${import.meta.env.BASE_URL}api/data.php`;

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
    public payload: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

export interface ServerStatus {
  configured: boolean;
  user: string | null;
  version: number | null;
  php?: string;
}

export interface StoredData {
  version: number;
  updatedAt: string | null;
  updatedBy: string | null;
  data: AppData | null;
}

const call = async <T>(action: string, body?: unknown): Promise<T> => {
  let res: Response;
  try {
    res = await fetch(`${API}?action=${action}`, {
      method: body === undefined ? 'GET' : 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: body === undefined ? {} : { 'Content-Type': 'application/json', 'X-Gestion-Asso': '1' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Serveur injoignable : vérifiez la connexion internet.', 0, 'network');
  }
  const text = await res.text();
  if (text.trimStart().startsWith('<?php')) {
    throw new ApiError("PHP n'est pas activé pour ce site sur l'hébergement.", res.status, 'no_php');
  }
  let json: Record<string, unknown>;
  try {
    json = JSON.parse(text);
  } catch {
    // page HTML (serveur de développement, PHP absent…) : pas de serveur de données
    throw new ApiError('Serveur de données absent.', res.status, 'no_server');
  }
  if (!res.ok || json.ok === false) {
    throw new ApiError(String(json.error ?? `Erreur ${res.status}`), res.status, json.code as string | undefined, json);
  }
  return json as T;
};

export const api = {
  status: () => call<ServerStatus>('status'),
  setup: (user: string, password: string, data?: AppData) => call<{ user: string }>('setup', { user, password, data }),
  login: (user: string, password: string) => call<{ user: string }>('login', { user, password }),
  logout: () => call('logout', {}),
  load: () => call<StoredData>('load'),
  save: (data: AppData, baseVersion: number, backup = false) =>
    call<{ version: number; updatedAt: string }>('save', { data, baseVersion, backup }),
  users: () => call<{ users: { name: string; createdAt: string | null }[] }>('users'),
  addUser: (user: string, password: string) => call('addUser', { user, password }),
  removeUser: (user: string) => call('removeUser', { user }),
  password: (current: string, next: string) => call('password', { current, new: next }),
  backups: () => call<{ backups: { file: string; date: string; size: number }[] }>('backups'),
  restore: (file: string) => call<StoredData>('restore', { file }),
};

// ---------------------------------------------------------------------------
// Enregistrement automatique
// ---------------------------------------------------------------------------
export type SyncState = 'saved' | 'pending' | 'saving' | 'error' | 'conflict' | 'auth';

export interface SyncInfo {
  state: SyncState;
  version: number;
  savedAt: Date | null;
  message?: string;
  conflict?: { updatedBy?: string; updatedAt?: string; version: number };
}

type Listener = (s: SyncInfo) => void;

/**
 * Regroupe les modifications (½ seconde), les envoie une à la fois, réessaie en cas de coupure,
 * et refuse d'écraser une version modifiée ailleurs (conflit signalé à l'utilisateur).
 */
export class Saver {
  private pendingData: AppData | null = null;
  private timer: number | undefined;
  private inFlight = false;
  private retryDelay = 2000;
  private listeners = new Set<Listener>();
  info: SyncInfo;

  constructor(version: number) {
    this.info = { state: 'saved', version, savedAt: null };
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.info);
    return () => this.listeners.delete(fn);
  }

  private set(patch: Partial<SyncInfo>) {
    this.info = { ...this.info, ...patch };
    this.listeners.forEach((l) => l(this.info));
  }

  get hasUnsaved(): boolean {
    return this.pendingData !== null || this.inFlight;
  }

  schedule(data: AppData) {
    this.pendingData = data;
    if (this.info.state === 'conflict' || this.info.state === 'auth') return; // attend la décision / la reconnexion
    this.set({ state: 'pending' });
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.flush(), 600);
  }

  /** Envoie tout de suite ce qui attend ; `force` écrase la version du serveur (après un conflit). */
  async flush(force = false, forcedBase?: number): Promise<void> {
    window.clearTimeout(this.timer);
    if (this.inFlight || !this.pendingData) return;
    const data = this.pendingData;
    this.pendingData = null;
    this.inFlight = true;
    this.set({ state: 'saving' });
    try {
      const base = force && forcedBase !== undefined ? forcedBase : this.info.version;
      const r = await api.save(data, base, force);
      this.retryDelay = 2000;
      this.inFlight = false;
      this.set({ state: this.pendingData ? 'pending' : 'saved', version: r.version, savedAt: new Date(), message: undefined, conflict: undefined });
      if (this.pendingData) this.timer = window.setTimeout(() => this.flush(), 300);
    } catch (e) {
      this.inFlight = false;
      if (!this.pendingData) this.pendingData = data; // rien n'est perdu : on garde la dernière version
      const err = e instanceof ApiError ? e : new ApiError(String(e), 0);
      if (err.code === 'conflict') {
        this.set({
          state: 'conflict',
          message: err.message,
          conflict: {
            updatedBy: err.payload.updatedBy as string,
            updatedAt: err.payload.updatedAt as string,
            version: Number(err.payload.version),
          },
        });
      } else if (err.status === 401) {
        this.set({ state: 'auth', message: 'Session expirée : reconnectez-vous pour enregistrer.' });
      } else {
        this.set({ state: 'error', message: err.message });
        this.timer = window.setTimeout(() => this.flush(), this.retryDelay);
        this.retryDelay = Math.min(this.retryDelay * 2, 60000);
      }
    }
  }

  /** Après reconnexion : reprend l'envoi de ce qui attendait. */
  resume() {
    if (this.info.state === 'auth') this.set({ state: this.pendingData ? 'pending' : 'saved', message: undefined });
    this.flush();
  }

  /** Conflit : garder mes modifications (la version du serveur est sauvegardée côté serveur avant d'être remplacée). */
  async overwrite(serverVersion: number) {
    this.set({ state: 'pending', conflict: undefined });
    await this.flush(true, serverVersion);
  }

  dispose() {
    window.clearTimeout(this.timer);
    this.listeners.clear();
  }
}
