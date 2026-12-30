import { type FormEvent, useCallback, useEffect, useState } from 'react';
import type { MemoryServer } from '../vault/server.ts';
import { addCredential, type CredentialDetails, listItems, type OpenVault, type VaultItem } from '../vault/vault.ts';
import { Field } from './Field.tsx';
import { useTask } from './useTask.ts';

interface VaultScreenProps {
  server: MemoryServer;
  vault: OpenVault;
  /** Changes whenever the stored data changes, so the list is read and checked again. */
  storedVersion: number;
  onStored: () => void;
  onLock: () => void;
}

const EMPTY: CredentialDetails = { title: '', username: '', password: '', website: '', notes: '' };

export function VaultScreen({ server, vault, storedVersion, onStored, onLock }: VaultScreenProps) {
  const [items, setItems] = useState<VaultItem[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState(EMPTY);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);
  const { busy, run } = useTask();

  useEffect(() => {
    let current = true;
    listItems(server, vault).then((loaded) => current && setItems(loaded), () => current && onLock());
    return () => {
      current = false;
    };
  }, [server, vault, storedVersion, onLock]);

  const set = useCallback((name: keyof CredentialDetails) => (value: string) => setDraft((old) => ({ ...old, [name]: value })), []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const missing = draft.title.trim() === '';
    setTitleError(missing ? 'Add a title.' : null);
    if (missing) return;
    void run(async () => {
      try {
        await addCredential(server, vault, { ...draft, title: draft.title.trim() });
        setDraft(EMPTY);
        setAdding(false);
        setMessage({ text: 'Encrypted and saved.', bad: false });
        onStored();
      } catch {
        setMessage({ text: 'Not saved. Your text is still here, so you can try again.', bad: true });
      }
    });
  };

  const closeForm = () => {
    setAdding(false);
    setDraft(EMPTY);
    setTitleError(null);
    setMessage(null);
  };

  return (
    <>
      <div className="heading">
        <h1>{vault.username}</h1>
        <button type="button" onClick={onLock}>Lock</button>
      </div>
      {items === null ? <p>Opening…</p> : items.length === 0 ? <p className="hint">Nothing saved yet.</p> : (
        <ul className="items">{items.map((item) => <Item key={item.id} item={item} />)}</ul>
      )}
      {!adding ? (
        <button type="button" className="primary" onClick={() => { setMessage(null); setAdding(true); }}>Add login</button>
      ) : (
        <form onSubmit={submit} noValidate>
          <Field label="Title" value={draft.title} onValue={set('title')} error={titleError} autoFocus />
          <div className="pair">
            <Field label="Username" value={draft.username} onValue={set('username')} />
            <Field label="Password" type="password" autoComplete="new-password" value={draft.password} onValue={set('password')} />
          </div>
          <Field label="Website" value={draft.website} onValue={set('website')} />
          <Field label="Notes" value={draft.notes} onValue={set('notes')} />
          <button type="submit" className="primary" disabled={busy}>{busy ? 'Encrypting…' : 'Save'}</button>
          <nav aria-label="Other options"><button type="button" disabled={busy} onClick={closeForm}>Cancel</button></nav>
        </form>
      )}
      <p role="status" className={message?.bad ? 'error' : 'hint'}>{message?.text}</p>
    </>
  );
}

function Item({ item }: { item: VaultItem }) {
  const [shown, setShown] = useState(false);
  if (!item.details) return <li className="bad"><strong>This item could not be verified</strong><span>Its stored data was changed.</span></li>;
  const { title, username, password, website, notes } = item.details;
  return (
    <li>
      <strong>{title}</strong>
      {[username, website, notes].filter(Boolean).map((text, i) => <span key={i}>{text}</span>)}
      {password && (
        <div className="secret">
          <code>{shown ? password : '•'.repeat(10)}</code>
          <button type="button" aria-label={`${shown ? 'Hide' : 'Show'} password for ${title}`} onClick={() => setShown(!shown)}>{shown ? 'Hide' : 'Show'}</button>
          <button type="button" aria-label={`Copy password for ${title}`} onClick={() => void navigator.clipboard.writeText(password).catch(() => setShown(true))}>Copy</button>
        </div>
      )}
    </li>
  );
}
