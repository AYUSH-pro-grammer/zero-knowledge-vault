import { type Bytes, randomBytes, utf8 } from './bytes.ts';

const FORMAT = 1;
const IV_BYTES = 12;

declare const sealed: unique symbol;

/** Encrypted data. Only this file can create one, so readable data cannot be passed to an upload by mistake. */
export interface SealedRecord {
  readonly format: number;
  readonly iv: Bytes;
  readonly ciphertext: Bytes;
  readonly [sealed]: true;
}

/** Where a record belongs. Decryption fails if any part differs (D04). */
export interface RecordPlace {
  accountId: string;
  itemId: string;
  part: 'details' | 'file';
  revision: number;
}

export type WrapPurpose = 'master' | 'recovery';

async function seal(key: CryptoKey, data: Bytes, boundTo: unknown[]): Promise<SealedRecord> {
  const iv = randomBytes(IV_BYTES);
  const params = { name: 'AES-GCM', iv, additionalData: utf8(JSON.stringify([...boundTo, FORMAT])) };
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt(params, key, data));
  return { format: FORMAT, iv, ciphertext } as SealedRecord;
}

async function open(key: CryptoKey, record: SealedRecord, boundTo: unknown[]): Promise<Bytes> {
  if (record.format !== FORMAT) throw new Error('Unknown record format');
  const params = { name: 'AES-GCM', iv: record.iv, additionalData: utf8(JSON.stringify([...boundTo, FORMAT])) };
  return new Uint8Array(await crypto.subtle.decrypt(params, key, record.ciphertext));
}

const recordBinding = (place: RecordPlace) => ['record', place.accountId, place.itemId, place.part, place.revision];
const keyBinding = (accountId: string, purpose: WrapPurpose) => ['vault-key', accountId, purpose];

export const sealDetails = (vaultKey: CryptoKey, place: RecordPlace, details: object): Promise<SealedRecord> =>
  seal(vaultKey, utf8(JSON.stringify(details)), recordBinding(place));

/** Throws if the record was changed or belongs somewhere else. */
export async function openDetails(vaultKey: CryptoKey, place: RecordPlace, record: SealedRecord): Promise<unknown> {
  return JSON.parse(new TextDecoder().decode(await open(vaultKey, record, recordBinding(place))));
}

export const wrapVaultKey = (wrappingKey: CryptoKey, accountId: string, purpose: WrapPurpose, vaultKey: Bytes) =>
  seal(wrappingKey, vaultKey, keyBinding(accountId, purpose));

/** Throws if the password or recovery key was wrong, or the copy belongs to another account. */
export const unwrapVaultKey = (wrappingKey: CryptoKey, accountId: string, purpose: WrapPurpose, wrapped: SealedRecord) =>
  open(wrappingKey, wrapped, keyBinding(accountId, purpose));
