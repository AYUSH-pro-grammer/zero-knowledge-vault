import { type FormEvent, useState } from 'react';
import { randomBytes } from '../crypto/bytes.ts';
import { cleanUsername, usernameProblem } from '../vault/rules.ts';
import { ServerError } from '../vault/server.ts';
import type { OpenVault, PendingVault } from '../vault/vault.ts';
import { Field } from './Field.tsx';
import { useTask } from './useTask.ts';

interface SaveKeyScreenProps {
  pending: PendingVault;
  username: string;
  recovering: boolean;
  onOpen: (vault: OpenVault) => void;
  onCancel: () => void;
}

/** Picks two different groups for the user to type back. */
function pickGroups(count: number): [number, number] {
  const [a, b] = randomBytes(2);
  const first = a! % count;
  const second = (first + 1 + (b! % (count - 1))) % count;
  return first < second ? [first, second] : [second, first];
}

export function SaveKeyScreen({ pending, username, recovering, onOpen, onCancel }: SaveKeyScreenProps) {
  const groups = pending.recoveryKey.split('-');
  const [asked] = useState(() => pickGroups(groups.length));
  const [typed, setTyped] = useState(['', '']);
  const [wrong, setWrong] = useState([false, false]);
  const [name, setName] = useState(username);
  const [nameError, setNameError] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const { busy, run } = useTask();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const mistakes = asked.map((group, i) => typed[i]!.trim().toUpperCase() !== groups[group]);
    setWrong(mistakes);
    setFailed(false);
    const finalName = cleanUsername(name);
    const problem = recovering ? null : usernameProblem(finalName);
    setNameError(problem);
    if (mistakes.some(Boolean) || problem) return;
    void run(async () => {
      try {
        onOpen(await pending.finish(finalName));
      } catch (error) {
        if (error instanceof ServerError && error.code === 'username-taken') {
          setNameError('This username is taken. Choose another. Your recovery key stays the same.');
        } else setFailed(true);
      }
    });
  };

  return (
    <>
      <h1>{recovering ? 'Save your new recovery key' : 'Save your recovery key'}</h1>
      <p>
        The only way back in if you forget your password. Shown once. Keep it offline, away from your username.
        {recovering && ' Your old key stops working when you finish.'}
      </p>
      <ol className="key" aria-label="Recovery key">
        {groups.map((group, i) => <li key={i}>{group}</li>)}
      </ol>
      <button type="button" onClick={() => void navigator.clipboard.writeText(pending.recoveryKey).then(() => setCopied(true), () => setCopied(false))}>
        {copied ? 'Copied' : 'Copy key'}
      </button>
      <form onSubmit={submit} noValidate>
        {nameError !== null && !recovering && <Field label="Username" value={name} onValue={setName} error={nameError} />}
        <div className="pair">
          {asked.map((group, i) => (
            <Field key={group} label={`Type group ${group + 1}`} className="mono" value={typed[i]!}
              onValue={(value) => setTyped(typed.map((old, at) => (at === i ? value : old)))}
              error={wrong[i] ? `That does not match group ${group + 1}.` : null} />
          ))}
        </div>
        {failed && (
          <p className="error" role="alert">
            {recovering ? 'This did not finish. Keep both recovery keys until you have unlocked your vault.' : 'Something went wrong. No vault was created.'}
          </p>
        )}
        <button type="submit" className="primary" disabled={busy}>{busy ? 'Opening…' : 'I saved it'}</button>
      </form>
      <nav aria-label="Other options">
        <button type="button" disabled={busy} onClick={onCancel}>Cancel</button>
      </nav>
    </>
  );
}
