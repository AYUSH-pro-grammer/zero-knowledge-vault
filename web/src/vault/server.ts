import { type Bytes, equalBytes, randomBytes, sha256, toBase64 } from '../crypto/bytes.ts';
import type { SealedRecord } from '../crypto/seal.ts';

export type ServerErrorCode = 'username-taken' | 'wrong-credentials' | 'no-session' | 'outdated';

export class ServerError extends Error {
  constructor(readonly code: ServerErrorCode) {
    super(code);
  }
}

/** The values that change together when a password is set at sign-up or recovery. */
export interface Credentials {
  salt: Bytes;
  kdfVersion: number;
  authKey: Bytes;
  wrappedVaultKey: SealedRecord;
  recoveryAuthKey: Bytes;
  recoveryWrappedVaultKey: SealedRecord;
}

export interface StoredItem {
  id: string;
  revision: number;
  details: SealedRecord;
}

type StoredCredentials = Omit<Credentials, 'authKey' | 'recoveryAuthKey'> & { authKeyHash: Bytes; recoveryAuthHash: Bytes };

export interface StoredAccount extends StoredCredentials {
  id: string;
  username: string;
  items: Map<string, StoredItem>;
}

const hashCredentials = async ({ authKey, recoveryAuthKey, ...rest }: Credentials): Promise<StoredCredentials> => ({
  ...rest,
  authKeyHash: await sha256(authKey),
  recoveryAuthHash: await sha256(recoveryAuthKey),
});

/**
 * Stands in for the real API while there is no backend. It keeps everything in memory, so a reload clears it.
 * Its methods follow the routes in docs/ARCHITECTURE.md, and it stores only what the real server would store.
 * Not included yet: attempt limits, session expiry and account limits.
 */
export class MemoryServer {
  private accounts = new Map<string, StoredAccount>();
  private sessions = new Map<string, string>();

  async register(username: string, accountId: string, credentials: Credentials): Promise<string> {
    const stored = await hashCredentials(credentials);
    if (this.accounts.has(username)) throw new ServerError('username-taken');
    this.accounts.set(username, { ...stored, id: accountId, username, items: new Map() });
    return this.startSession(username);
  }

  async getParams(username: string): Promise<{ salt: Bytes; kdfVersion: number }> {
    const { salt, kdfVersion } = this.account(username);
    return { salt, kdfVersion };
  }

  async signIn(username: string, authKey: Bytes) {
    const account = this.account(username);
    if (!equalBytes(await sha256(authKey), account.authKeyHash)) throw new ServerError('wrong-credentials');
    return { session: this.startSession(username), accountId: account.id, wrappedVaultKey: account.wrappedVaultKey };
  }

  async signOut(session: string): Promise<void> {
    this.sessions.delete(session);
  }

  async startRecovery(username: string, recoveryAuthKey: Bytes) {
    const account = await this.checkRecovery(username, recoveryAuthKey);
    return { accountId: account.id, recoveryWrappedVaultKey: account.recoveryWrappedVaultKey };
  }

  /** Replaces every password value at once and signs out all devices. The old recovery key stops working. */
  async completeRecovery(username: string, recoveryAuthKey: Bytes, credentials: Credentials): Promise<string> {
    const stored = await hashCredentials(credentials);
    const account = await this.checkRecovery(username, recoveryAuthKey);
    Object.assign(account, stored);
    for (const [session, owner] of this.sessions) if (owner === username) this.sessions.delete(session);
    return this.startSession(username);
  }

  async listItems(session: string): Promise<StoredItem[]> {
    return [...this.signedIn(session).items.values()];
  }

  async saveItem(session: string, item: StoredItem): Promise<void> {
    const { items } = this.signedIn(session);
    if (item.revision !== (items.get(item.id)?.revision ?? 0) + 1) throw new ServerError('outdated');
    items.set(item.id, item);
  }

  /** Everything the server holds about one account. Used by the demo panel and the tests. */
  inspect(username: string): StoredAccount | undefined {
    return this.accounts.get(username);
  }

  private account(username: string): StoredAccount {
    const account = this.accounts.get(username);
    if (!account) throw new ServerError('wrong-credentials');
    return account;
  }

  private async checkRecovery(username: string, recoveryAuthKey: Bytes): Promise<StoredAccount> {
    const hash = await sha256(recoveryAuthKey);
    const account = this.account(username);
    if (!equalBytes(hash, account.recoveryAuthHash)) throw new ServerError('wrong-credentials');
    return account;
  }

  private startSession(username: string): string {
    const session = toBase64(randomBytes(32));
    this.sessions.set(session, username);
    return session;
  }

  private signedIn(session: string): StoredAccount {
    const username = this.sessions.get(session);
    if (username === undefined) throw new ServerError('no-session');
    return this.account(username);
  }
}
