import { argon2Sync, hkdfSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { equalBytes, randomBytes, utf8 } from '../src/crypto/bytes.ts';
import { deriveMasterKeys, importAesKey } from '../src/crypto/keys.ts';
import { formatRecoveryKey, generateRecoveryKey, parseRecoveryKey } from '../src/crypto/recoveryKey.ts';
import { openDetails, type RecordPlace, sealDetails, type SealedRecord, unwrapVaultKey, wrapVaultKey } from '../src/crypto/seal.ts';

const PASSWORD = 'invented test passphrase';

describe('master password keys', () => {
  it('match an independent implementation (Node.js) with the D03 settings', async () => {
    const salt = randomBytes(16);
    const master = argon2Sync('argon2id', { message: utf8(PASSWORD), nonce: salt, parallelism: 4, tagLength: 32, memory: 65536, passes: 3 });
    const expected = new Uint8Array(hkdfSync('sha256', master, new Uint8Array(32), 'vault/auth/v1', 32));
    const { authKey, wrappingKey } = await deriveMasterKeys(PASSWORD, salt, 1);
    expect(equalBytes(authKey, expected)).toBe(true);
    expect(wrappingKey.extractable).toBe(false);
  });

  it('are the same when a device encodes accents differently', async () => {
    const salt = randomBytes(16);
    const [composed, decomposed] = await Promise.all(['caf\u00e9 invented phrase', 'cafe\u0301 invented phrase'].map((p) => deriveMasterKeys(p, salt, 1)));
    expect(equalBytes(composed!.authKey, decomposed!.authKey)).toBe(true);
  });

  it('refuse settings the browser does not know', async () => {
    await expect(deriveMasterKeys(PASSWORD, randomBytes(16), 0)).rejects.toThrow('unknown password-hashing version');
    await expect(deriveMasterKeys(PASSWORD, randomBytes(8), 1)).rejects.toThrow('wrong length');
  });
});

describe('encrypted records', () => {
  const place: RecordPlace = { accountId: 'account-a', itemId: 'item-1', part: 'details', revision: 1 };
  const details = { title: 'MARKER' };
  const setUp = async () => {
    const key = await importAesKey(randomBytes(32));
    return { key, record: await sealDetails(key, place, details) };
  };

  it('open in the right place', async () => {
    const { key, record } = await setUp();
    expect(await openDetails(key, place, record)).toEqual(details);
  });

  it('use a new IV every time', async () => {
    const { key, record } = await setUp();
    expect(equalBytes((await sealDetails(key, place, details)).iv, record.iv)).toBe(false);
  });

  it.each<[string, Partial<RecordPlace>]>([
    ['account', { accountId: 'account-b' }],
    ['item', { itemId: 'item-2' }],
    ['part', { part: 'file' }],
    ['revision', { revision: 2 }],
  ])('are refused under a different %s', async (_name, change) => {
    const { key, record } = await setUp();
    await expect(openDetails(key, { ...place, ...change }, record)).rejects.toThrow();
  });

  it('are refused if any single byte changes', async () => {
    const { key, record } = await setUp();
    for (const field of ['iv', 'ciphertext'] as const) {
      for (let i = 0; i < record[field].length; i++) {
        const changed = record[field].slice();
        changed[i]! ^= 1;
        await expect(openDetails(key, place, { ...record, [field]: changed } as SealedRecord)).rejects.toThrow();
      }
    }
  });

  it('keep the password copy and recovery copy of the vault key apart', async () => {
    const key = await importAesKey(randomBytes(32));
    const wrapped = await wrapVaultKey(key, 'account-a', 'master', randomBytes(32));
    await expect(unwrapVaultKey(key, 'account-a', 'recovery', wrapped)).rejects.toThrow();
    await expect(unwrapVaultKey(key, 'account-b', 'master', wrapped)).rejects.toThrow();
  });
});

describe('recovery key text', () => {
  it('has 14 groups and reads back, including common misreadings', async () => {
    const key = generateRecoveryKey();
    const text = await formatRecoveryKey(key);
    expect(text).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){13}[0-9A-HJKMNP-TV-Z]{4}$/);
    const misread = text.toLowerCase().replaceAll('-', ' ').replaceAll('0', 'o').replaceAll('1', 'l');
    for (const typed of [text, misread]) expect(equalBytes((await parseRecoveryKey(typed))!, key)).toBe(true);
  });

  it('is rejected when one character is wrong, missing or added', async () => {
    const text = (await formatRecoveryKey(generateRecoveryKey())).replaceAll('-', '');
    for (let i = 0; i < text.length; i++) {
      const wrong = text[i] === 'A' ? 'B' : 'A';
      expect(await parseRecoveryKey(text.slice(0, i) + wrong + text.slice(i + 1))).toBeNull();
    }
    for (const typed of ['', text.slice(1), `${text}A`, `${text.slice(1)}!`]) expect(await parseRecoveryKey(typed)).toBeNull();
  });
});
