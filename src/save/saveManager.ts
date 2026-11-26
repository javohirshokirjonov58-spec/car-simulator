import { SaveSlotMeta } from '../types';

const STORAGE_PREFIX = 'euroagro_save_v1_';
const BACKUP_SUFFIX = '_backup';
const AUTO_SAVE_SLOT = 'autosave';
const AES_SECRET_MATERIAL = 'EuroAgroDrive3D::AES256::KeyMaterial::2026';

export interface SaveEnvelope {
  version: number;
  encrypted: boolean;
  iv?: string;
  payload: string;
  checksum: string;
  meta: SaveSlotMeta;
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function computeChecksum(str: string): string {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

async function deriveAes256Key(): Promise<CryptoKey | null> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return null;
  const raw = new TextEncoder().encode(AES_SECRET_MATERIAL);
  const digest = await subtle.digest('SHA-256', raw);
  return subtle.importKey('raw', digest, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function encryptAes256(plainText: string): Promise<{ cipherB64: string; ivB64: string; encrypted: boolean }> {
  const key = await deriveAes256Key();
  if (!key || !globalThis.crypto) {
    return { cipherB64: toBase64(new TextEncoder().encode(plainText)), ivB64: '', encrypted: false };
  }
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plainText);
  const cipherBuf = await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  return {
    cipherB64: toBase64(new Uint8Array(cipherBuf)),
    ivB64: toBase64(iv),
    encrypted: true,
  };
}

export async function decryptAes256(cipherB64: string, ivB64: string, encrypted: boolean): Promise<string> {
  if (!encrypted || !ivB64) {
    return new TextDecoder().decode(fromBase64(cipherB64));
  }
  const key = await deriveAes256Key();
  if (!key || !globalThis.crypto) {
    throw new Error('WebCrypto AES-256 key unavailable');
  }
  const iv = fromBase64(ivB64);
  const cipherBytes = fromBase64(cipherB64);
  const plainBuf = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    cipherBytes as BufferSource
  );
  return new TextDecoder().decode(plainBuf);
}

export class SaveManager {
  public static readonly MANUAL_SLOTS = ['slot1', 'slot2', 'slot3', 'slot4', 'slot5'] as const;
  public static readonly AUTO_SLOT = AUTO_SAVE_SLOT;

  public async saveToSlot<T>(slotId: string, data: T, meta: Omit<SaveSlotMeta, 'slotId' | 'savedAt' | 'encrypted'>): Promise<SaveSlotMeta> {
    const json = JSON.stringify(data);
    const enc = await encryptAes256(json);
    const fullMeta: SaveSlotMeta = {
      ...meta,
      slotId,
      savedAt: new Date().toISOString(),
      encrypted: enc.encrypted,
    };
    const envelope: SaveEnvelope = {
      version: 1,
      encrypted: enc.encrypted,
      iv: enc.ivB64,
      payload: enc.cipherB64,
      checksum: computeChecksum(enc.cipherB64),
      meta: fullMeta,
    };

    const key = `${STORAGE_PREFIX}${slotId}`;
    const existing = localStorage.getItem(key);
    if (existing) {
      // Preserve previous valid save as backup against corruption
      localStorage.setItem(`${key}${BACKUP_SUFFIX}`, existing);
    }
    localStorage.setItem(key, JSON.stringify(envelope));
    return fullMeta;
  }

  public async loadFromSlot<T>(slotId: string): Promise<{ data: T; meta: SaveSlotMeta; recoveredFromBackup: boolean } | null> {
    const key = `${STORAGE_PREFIX}${slotId}`;
    const rawPrimary = localStorage.getItem(key);
    if (rawPrimary) {
      try {
        const parsed = await this.decodeEnvelope<T>(rawPrimary);
        return { ...parsed, recoveredFromBackup: false };
      } catch {
        // Fall through to backup recovery
      }
    }

    const rawBackup = localStorage.getItem(`${key}${BACKUP_SUFFIX}`);
    if (rawBackup) {
      const parsed = await this.decodeEnvelope<T>(rawBackup);
      return { ...parsed, recoveredFromBackup: true };
    }
    return null;
  }

  private async decodeEnvelope<T>(raw: string): Promise<{ data: T; meta: SaveSlotMeta }> {
    const env = JSON.parse(raw) as SaveEnvelope;
    if (computeChecksum(env.payload) !== env.checksum) {
      throw new Error('Save checksum mismatch — corrupted payload');
    }
    const plain = await decryptAes256(env.payload, env.iv ?? '', env.encrypted);
    return {
      data: JSON.parse(plain) as T,
      meta: env.meta,
    };
  }

  public listSlots(): SaveSlotMeta[] {
    const allIds = [AUTO_SAVE_SLOT, ...SaveManager.MANUAL_SLOTS];
    const results: SaveSlotMeta[] = [];
    for (const id of allIds) {
      const raw = localStorage.getItem(`${STORAGE_PREFIX}${id}`);
      if (!raw) continue;
      try {
        const env = JSON.parse(raw) as SaveEnvelope;
        results.push(env.meta);
      } catch {
        // Ignore corrupted listing metadata
      }
    }
    return results;
  }

  public deleteSlot(slotId: string): void {
    localStorage.removeItem(`${STORAGE_PREFIX}${slotId}`);
    localStorage.removeItem(`${STORAGE_PREFIX}${slotId}${BACKUP_SUFFIX}`);
  }
}

export const saveManager = new SaveManager();
