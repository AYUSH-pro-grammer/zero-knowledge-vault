import { type Bytes, randomBytes } from '../crypto/bytes.ts';
import { deriveMasterKeys, deriveRecoveryKeys, importAesKey, KDF_VERSION, SALT_BYTES } from '../crypto/keys.ts';
import { formatRecoveryKey, generateRecoveryKey, parseRecoveryKey } from '../crypto/recoveryKey.ts';
import { openDetails, sealDetails, unwrapVaultKey, wrapVaultKey } from '../crypto/seal.ts';
import { type Credentials, type MemoryServer, ServerError } from './server.ts';

export interface CredentialDetails {
  title: string;
  username: string;
  password: string;
  website: string;
  notes: string;
}

/** `details` is null when the item failed its integrity check. */
export interface VaultItem {
  id: string;
  revision: number;
  details: CredentialDetails | null;
}

export interface OpenVault {
  username: string;
  accountId: string;
  session: string;
  vaultKey: CryptoKey;
}

/** New keys that are ready but not sent. The user must save the recovery key before `finish` is called. */
export interface PendingVault {
  recoveryKey: string;
  finish(username: string): Promise<OpenVault>;
}

async function prepareCredentials(accountId: string, masterPassword: string, vaultKey: Bytes) {
  const salt = randomBytes(SALT_BYTES);
  const recoveryKey = generateRecoveryKey();
  const [master, recovery] = await Promise.all([
    deriveMasterKeys(masterPassword, salt, KDF_VERSION),
    deriveRecoveryKeys(recoveryKey),
  ]);
  const credentials: Credentials = {
    salt,
    kdfVersion: KDF_VERSION,
    authKey: master.authKey,
    wrappedVaultKey: await wrapVaultKey(master.wrappingKey, accountId, 'master', vaultKey),
    recoveryAuthKey: recovery.authKey,
    recoveryWrappedVaultKey: await wrapVaultKey(recovery.wrappingKey, accountId, 'recovery', vaultKey),
  };
  const shown = await formatRecoveryKey(recoveryKey);
  recoveryKey.fill(0);
  return { credentials, recoveryKey: shown };
}

/** Makes a usable key that cannot be read back, and clears the readable copy. */
async function lockAway(rawVaultKey: Bytes): Promise<CryptoKey> {
  const vaultKey = await importAesKey(rawVaultKey);
  rawVaultKey.fill(0);
  return vaultKey;
}

/** F01. Nothing is sent until `finish`, so a taken username can be changed without a new recovery key. */
export async function prepareVault(server: MemoryServer, masterPassword: string): Promise<PendingVault> {
  const accountId = crypto.randomUUID();
  const rawVaultKey = randomBytes(32);
  const { credentials, recoveryKey } = await prepareCredentials(accountId, masterPassword, rawVaultKey);
  const vaultKey = await lockAway(rawVaultKey);
  return {
    recoveryKey,
    finish: async (username) => ({
      username,
      accountId,
      vaultKey,
      session: await server.register(username, accountId, credentials),
    }),
  };
}

/** F02 */
export async function unlockVault(server: MemoryServer, username: string, masterPassword: string): Promise<OpenVault> {
  const { salt, kdfVersion } = await server.getParams(username);
  const keys = await deriveMasterKeys(masterPassword, salt, kdfVersion);
  const { session, accountId, wrappedVaultKey } = await server.signIn(username, keys.authKey);
  const vaultKey = await lockAway(await unwrapVaultKey(keys.wrappingKey, accountId, 'master', wrappedVaultKey));
  return { username, accountId, session, vaultKey };
}

/** F09. Returns null if the recovery key is mistyped, before anything is sent. */
export async function prepareRecovery(
  server: MemoryServer,
  username: string,
  recoveryKeyText: string,
  newMasterPassword: string,
): Promise<PendingVault | null> {
  const oldRecoveryKey = await parseRecoveryKey(recoveryKeyText);
  if (!oldRecoveryKey) return null;
  const old = await deriveRecoveryKeys(oldRecoveryKey);
  oldRecoveryKey.fill(0);
  const { accountId, recoveryWrappedVaultKey } = await server.startRecovery(username, old.authKey);
  const rawVaultKey = await unwrapVaultKey(old.wrappingKey, accountId, 'recovery', recoveryWrappedVaultKey);
  const { credentials, recoveryKey } = await prepareCredentials(accountId, newMasterPassword, rawVaultKey);
  const vaultKey = await lockAway(rawVaultKey);
  return {
    recoveryKey,
    finish: async () => ({
      username,
      accountId,
      vaultKey,
      session: await server.completeRecovery(username, old.authKey, credentials),
    }),
  };
}

/** F03 */
export async function addCredential(server: MemoryServer, vault: OpenVault, details: CredentialDetails): Promise<void> {
  const place = { accountId: vault.accountId, itemId: crypto.randomUUID(), part: 'details', revision: 1 } as const;
  const sealed = await sealDetails(vault.vaultKey, place, details);
  await server.saveItem(vault.session, { id: place.itemId, revision: place.revision, details: sealed });
}

/** F05. An item that fails its integrity check is listed without contents, and the others still open. */
export async function listItems(server: MemoryServer, vault: OpenVault): Promise<VaultItem[]> {
  const items = await server.listItems(vault.session);
  return Promise.all(
    items.map(async ({ id, revision, details }) => {
      const place = { accountId: vault.accountId, itemId: id, part: 'details', revision } as const;
      const opened = await openDetails(vault.vaultKey, place, details).catch(() => null);
      return { id, revision, details: opened as CredentialDetails | null };
    }),
  );
}

export const isWrongCredentials = (error: unknown): boolean => error instanceof ServerError && error.code === 'wrong-credentials';
