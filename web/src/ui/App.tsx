import { useCallback, useEffect, useState } from 'react';
import { MemoryServer } from '../vault/server.ts';
import type { OpenVault, PendingVault } from '../vault/vault.ts';
import { SaveKeyScreen } from './SaveKeyScreen.tsx';
import { ServerPanel } from './ServerPanel.tsx';
import { type StartMode, StartScreen } from './StartScreen.tsx';
import { VaultScreen } from './VaultScreen.tsx';

const IDLE_LIMIT_MS = 10 * 60 * 1000;

type Screen =
  | { name: 'start'; mode: StartMode; notice?: string }
  | { name: 'save-key'; pending: PendingVault; recovering: boolean }
  | { name: 'open'; vault: OpenVault };

export function App() {
  const [server] = useState(() => new MemoryServer());
  const [screen, setScreen] = useState<Screen>({ name: 'start', mode: 'create' });
  const [username, setUsername] = useState('');
  const [storedVersion, setStoredVersion] = useState(0);
  const [unlockTime, setUnlockTime] = useState<number | null>(null);
  const vault = screen.name === 'open' ? screen.vault : null;

  const stored = useCallback(() => setStoredVersion((version) => version + 1), []);

  const open = (next: OpenVault, milliseconds: number | null = null) => {
    setUsername(next.username);
    setUnlockTime(milliseconds);
    setScreen({ name: 'open', vault: next });
  };

  /** Leaving this screen drops the only reference to the vault key and the readable items (F07). */
  const lock = useCallback((notice = 'Vault locked.') => {
    if (vault) void server.signOut(vault.session);
    setScreen({ name: 'start', mode: 'unlock', notice });
  }, [server, vault]);
  const lockNow = useCallback(() => lock(), [lock]);

  useEffect(() => {
    if (!vault) return;
    const lockIdle = () => lock('Vault locked after 10 minutes without activity.');
    let timer = setTimeout(lockIdle, IDLE_LIMIT_MS);
    const restart = () => {
      clearTimeout(timer);
      timer = setTimeout(lockIdle, IDLE_LIMIT_MS);
    };
    const events = ['pointerdown', 'pointermove', 'keydown', 'wheel'] as const;
    for (const name of events) addEventListener(name, restart, { passive: true });
    return () => {
      clearTimeout(timer);
      for (const name of events) removeEventListener(name, restart);
    };
  }, [vault, lock]);

  const tamper = (itemId: string) => {
    server.inspect(username)!.items.get(itemId)!.details.ciphertext[0]! ^= 1;
    stored();
  };

  return (
    <main>
      <p className="hint">Prototype. Made-up data only. Reloading erases everything.</p>
      {screen.name === 'start' && (
        <>
          {screen.notice && <p role="status">{screen.notice}</p>}
          <StartScreen server={server} initialMode={screen.mode} initialUsername={username} onOpen={open}
            onPending={(pending, name, recovering) => {
              setUsername(name);
              setScreen({ name: 'save-key', pending, recovering });
            }} />
        </>
      )}
      {screen.name === 'save-key' && (
        <SaveKeyScreen pending={screen.pending} username={username} recovering={screen.recovering} onOpen={open}
          onCancel={() => setScreen({ name: 'start', mode: screen.recovering ? 'recover' : 'create' })} />
      )}
      {screen.name === 'open' && (
        <VaultScreen server={server} vault={screen.vault} storedVersion={storedVersion} onStored={stored} onLock={lockNow} />
      )}
      <ServerPanel account={server.inspect(username)} unlockTime={unlockTime} onTamper={tamper} />
    </main>
  );
}
