import { type Bytes, toBase64 } from '../crypto/bytes.ts';
import type { StoredAccount } from '../vault/server.ts';

const short = (data: Bytes) => {
  const text = toBase64(data);
  return text.length > 28 ? `${text.slice(0, 28)}…` : text;
};

interface ServerPanelProps {
  account: StoredAccount | undefined;
  unlockTime: number | null;
  /** Changes one stored byte, to show that the browser notices (N02). */
  onTamper: (itemId: string) => void;
}

/** Shows exactly what the stand-in server holds. */
export function ServerPanel({ account, unlockTime, onTamper }: ServerPanelProps) {
  const readable: [string, string][] = account
    ? [['Username', account.username], ['Password-hashing version', String(account.kdfVersion)], ['Items', String(account.items.size)]]
    : [];
  const scrambled: [string, string][] = account
    ? [
        ['Salt', short(account.salt)],
        ['Password check', short(account.authKeyHash)],
        ['Recovery check', short(account.recoveryAuthHash)],
        ['Vault key, for password', short(account.wrappedVaultKey.ciphertext)],
        ['Vault key, for recovery', short(account.recoveryWrappedVaultKey.ciphertext)],
      ]
    : [];
  return (
    <details>
      <summary>What the server sees</summary>
      {!account ? <p>Nothing yet.</p> : (
        <>
          <h2>Can read</h2>
          <dl>{readable.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
          <h2>Random, hashed or encrypted</h2>
          <dl>
            {scrambled.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
            {[...account.items.values()].map((item, i) => (
              <div key={item.id}>
                <dt>Item {i + 1}, {item.details.ciphertext.length} bytes</dt>
                <dd>
                  {short(item.details.ciphertext)}{' '}
                  <button type="button" aria-label={`Change one byte of item ${i + 1}`} onClick={() => onTamper(item.id)}>Tamper</button>
                </dd>
              </div>
            ))}
          </dl>
          {unlockTime !== null && <p>Last unlock took {Math.round(unlockTime)} ms.</p>}
        </>
      )}
    </details>
  );
}
