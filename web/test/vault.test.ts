import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Bytes } from '../src/crypto/bytes.ts';
import { cleanUsername, passwordProblem, usernameProblem } from '../src/vault/rules.ts';
import { MemoryServer, ServerError } from '../src/vault/server.ts';
import { addCredential, listItems, prepareRecovery, prepareVault, unlockVault } from '../src/vault/vault.ts';

const FIRST = 'MARKER first invented passphrase';
const SECOND = 'MARKER second invented passphrase';
const ITEM = { title: 'MARKER-title', username: 'MARKER-user', password: 'MARKER-secret', website: 'https://MARKER.test', notes: 'MARKER-notes' };

/** Collects every string and byte array inside a value. */
function flatten(value: unknown, found: Buffer[] = []): Buffer[] {
  if (typeof value === 'string') found.push(Buffer.from(value));
  else if (value instanceof Uint8Array) found.push(Buffer.from(value));
  else if (value instanceof Map) for (const entry of value) flatten(entry, found);
  else if (value && typeof value === 'object') for (const entry of Object.values(value)) flatten(entry, found);
  return found;
}

/** Records a copy of everything passed to the server. */
function recordingServer() {
  const server = new MemoryServer();
  const sent: Buffer[] = [];
  const proxy = new Proxy(server, {
    get(target, name) {
      const member = Reflect.get(target, name) as unknown;
      if (typeof member !== 'function' || name === 'inspect') return typeof member === 'function' ? member.bind(target) : member;
      return (...args: unknown[]) => {
        flatten(args, sent);
        return member.apply(target, args);
      };
    },
  });
  return { server: proxy, sent };
}

const isWrong = (error: unknown) => error instanceof ServerError && error.code === 'wrong-credentials';
const create = async (server: MemoryServer, username = 'student-a', password = FIRST) => {
  const pending = await prepareVault(server, password);
  return { recoveryKey: pending.recoveryKey, vault: await pending.finish(username) };
};

afterEach(() => vi.restoreAllMocks());

describe('vault journey', () => {
  it('saves a credential and opens it again after locking (F01, F02, F03, F07)', async () => {
    const server = new MemoryServer();
    const { vault } = await create(server);
    await addCredential(server, vault, ITEM);
    await server.signOut(vault.session);
    await expect(listItems(server, vault)).rejects.toThrow('no-session');
    const again = await unlockVault(server, 'student-a', FIRST);
    expect((await listItems(server, again)).map((item) => item.details)).toEqual([ITEM]);
  });

  it('gives the same error for a wrong password and an unknown username (F02)', async () => {
    const server = new MemoryServer();
    await create(server);
    await expect(unlockVault(server, 'student-a', SECOND)).rejects.toSatisfy(isWrong);
    await expect(unlockVault(server, 'nobody', FIRST)).rejects.toSatisfy(isWrong);
  });

  it('keeps the same recovery key when a username is taken (F01)', async () => {
    const server = new MemoryServer();
    await create(server);
    const pending = await prepareVault(server, SECOND);
    await expect(pending.finish('student-a')).rejects.toThrow('username-taken');
    await pending.finish('student-b');
    expect(await prepareRecovery(server, 'student-b', pending.recoveryKey, FIRST)).not.toBeNull();
  });

  it('recovers items, then refuses the old password, old recovery key and old session (F09)', async () => {
    const server = new MemoryServer();
    const { vault, recoveryKey } = await create(server);
    await addCredential(server, vault, ITEM);
    const pending = (await prepareRecovery(server, 'student-a', recoveryKey, SECOND))!;
    await expect(unlockVault(server, 'student-a', FIRST)).resolves.toBeDefined(); // nothing changes until finish
    const recovered = await pending.finish('student-a');
    expect((await listItems(server, recovered))[0]!.details).toEqual(ITEM);
    expect(pending.recoveryKey).not.toBe(recoveryKey);
    await expect(listItems(server, vault)).rejects.toThrow('no-session');
    await expect(unlockVault(server, 'student-a', FIRST)).rejects.toSatisfy(isWrong);
    await expect(prepareRecovery(server, 'student-a', recoveryKey, FIRST)).rejects.toSatisfy(isWrong);
    await expect(unlockVault(server, 'student-a', SECOND)).resolves.toBeDefined();
  });

  it('refuses a recovery that was prepared before another one finished (F09)', async () => {
    const server = new MemoryServer();
    const { recoveryKey } = await create(server);
    const [one, two] = await Promise.all([FIRST, SECOND].map((password) => prepareRecovery(server, 'student-a', recoveryKey, password)));
    await one!.finish('student-a');
    await expect(two!.finish('student-a')).rejects.toSatisfy(isWrong);
  });

  it('catches a mistyped recovery key before sending anything (F09)', async () => {
    const { server, sent } = recordingServer();
    expect(await prepareRecovery(server, 'student-a', 'ABCD-EFGH', SECOND)).toBeNull();
    expect(sent).toEqual([]);
  });

  it("refuses another account's recovery key and hides its items (access)", async () => {
    const server = new MemoryServer();
    const a = await create(server);
    const b = await create(server, 'student-b', SECOND);
    await addCredential(server, a.vault, ITEM);
    expect(await listItems(server, b.vault)).toEqual([]);
    await expect(prepareRecovery(server, 'student-a', b.recoveryKey, SECOND)).rejects.toSatisfy(isWrong);
  });
});

describe('what the server sees', () => {
  it('never includes contents, passwords, recovery keys or raw keys (N01)', async () => {
    const { server, sent } = recordingServer();
    const { vault, recoveryKey } = await create(server);
    await addCredential(server, vault, ITEM);
    const pending = (await prepareRecovery(server, 'student-a', recoveryKey, SECOND))!;
    await pending.finish('student-a');
    const everything = Buffer.concat([...sent, ...flatten(server.inspect('student-a'))]);

    const secrets = [recoveryKey, pending.recoveryKey].flatMap((key) => [key, key.replaceAll('-', '')]);
    expect(sent.length).toBeGreaterThan(10);
    expect(everything.includes('student-a')).toBe(true); // proves the search can find something
    expect(everything.toString('latin1').toUpperCase()).not.toContain('MARKER');
    for (const secret of secrets) expect(everything.includes(secret)).toBe(false);
  });

  it('never includes the random vault key or recovery key bytes (N01)', async () => {
    const real = crypto.getRandomValues.bind(crypto);
    const generated: Buffer[] = [];
    vi.spyOn(crypto, 'getRandomValues').mockImplementation(((array: Bytes) => {
      real(array);
      if (array.length === 32) generated.push(Buffer.from(array));
      return array;
    }) as typeof crypto.getRandomValues);
    const { server, sent } = recordingServer();
    const pending = await prepareVault(server, FIRST);
    expect(generated).toHaveLength(2); // the vault key and the recovery key
    await pending.finish('student-a');
    const everything = Buffer.concat([...sent, ...flatten(server.inspect('student-a'))]);
    for (const key of generated.slice(0, 2)) expect(everything.includes(key)).toBe(false);
  });

  it('cannot swap two items without being noticed (N02)', async () => {
    const server = new MemoryServer();
    const { vault } = await create(server);
    for (const title of ['one', 'two', 'three']) await addCredential(server, vault, { ...ITEM, title });
    const { items } = server.inspect('student-a')!;
    const [one, two] = [...items.values()];
    [one!.details, two!.details] = [two!.details, one!.details];
    expect((await listItems(server, vault)).map((item) => item.details?.title ?? null)).toEqual([null, null, 'three']);
  });

  it('cannot weaken password hashing (D03)', async () => {
    const { server, sent } = recordingServer();
    await create(server);
    server.inspect('student-a')!.kdfVersion = 0;
    const before = sent.length;
    await expect(unlockVault(server, 'student-a', FIRST)).rejects.toThrow('unknown password-hashing version');
    expect(sent.length - before).toBe(1); // only the username was sent
  });

  it('is never given readable details, because the compiler rejects it', () => {
    const wrong = (server: MemoryServer) =>
      // @ts-expect-error readable data is not a SealedRecord
      server.saveItem('session', { id: 'x', revision: 1, details: ITEM });
    expect(wrong).toBeTypeOf('function');
  });
});

describe('sign-up rules (F01)', () => {
  it('check the password', () => {
    expect(passwordProblem('fourteen chars')).toContain('15');
    expect(passwordProblem('passwordpassword')).toContain('easy to guess');
    expect(passwordProblem('aaaaaaaaaaaaaaaaaaaa')).toContain('easy to guess');
    expect(passwordProblem(FIRST)).toBeNull();
  });

  it('check the username', () => {
    expect(usernameProblem(cleanUsername('  Student-A '))).toBeNull();
    for (const bad of ['ab', 'a'.repeat(33), 'has space', 'name@mail']) expect(usernameProblem(bad)).not.toBeNull();
  });
});
