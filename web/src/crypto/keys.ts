import { argon2id } from 'hash-wasm';
import { type Bytes, utf8 } from './bytes.ts';

/**
 * Argon2id settings by version (D03). The server stores only the version number.
 * An unknown version is refused, so a server cannot ask for weaker settings.
 */
const KDF_SETTINGS = new Map([[1, { memorySize: 64 * 1024, iterations: 3, parallelism: 4 }]]);
export const KDF_VERSION = 1;
export const SALT_BYTES = 16;

/** The auth key is sent to the server. The wrapping key never leaves the browser. */
export interface KeyPair {
  authKey: Bytes;
  wrappingKey: CryptoKey;
}

async function hkdf(secret: Bytes, purpose: string): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  const params = { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: utf8(purpose) };
  return new Uint8Array(await crypto.subtle.deriveBits(params, key, 256));
}

/** Imports a key that page code can use but cannot read back. */
export const importAesKey = (raw: Bytes): Promise<CryptoKey> =>
  crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);

async function splitKey(secret: Bytes, authPurpose: string, wrapPurpose: string): Promise<KeyPair> {
  const [authKey, wrapRaw] = await Promise.all([hkdf(secret, authPurpose), hkdf(secret, wrapPurpose)]);
  const wrappingKey = await importAesKey(wrapRaw);
  wrapRaw.fill(0);
  return { authKey, wrappingKey };
}

export async function deriveMasterKeys(masterPassword: string, salt: Bytes, kdfVersion: number): Promise<KeyPair> {
  const settings = KDF_SETTINGS.get(kdfVersion);
  if (!settings) throw new Error(`Refusing unknown password-hashing version ${kdfVersion}`);
  if (salt.length !== SALT_BYTES) throw new Error('Refusing a salt of the wrong length');
  const masterKey = (await argon2id({
    // The same characters can be encoded differently on different devices. NFKC makes them match.
    password: masterPassword.normalize('NFKC'),
    salt,
    ...settings,
    hashLength: 32,
    outputType: 'binary',
  })) as Bytes;
  const keys = await splitKey(masterKey, 'vault/auth/v1', 'vault/wrap/v1');
  masterKey.fill(0);
  return keys;
}

/** A recovery key is 256 random bits, so it needs no Argon2id. */
export const deriveRecoveryKeys = (recoveryKey: Bytes): Promise<KeyPair> =>
  splitKey(recoveryKey, 'vault/recovery-auth/v1', 'vault/recovery-wrap/v1');
