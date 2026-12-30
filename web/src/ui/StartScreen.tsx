import { type FormEvent, useState } from 'react';
import { cleanUsername, MIN_PASSWORD_LENGTH, passwordProblem, usernameProblem } from '../vault/rules.ts';
import type { MemoryServer } from '../vault/server.ts';
import { isWrongCredentials, type OpenVault, type PendingVault, prepareRecovery, prepareVault, unlockVault } from '../vault/vault.ts';
import { Field } from './Field.tsx';
import { useTask } from './useTask.ts';

export type StartMode = 'create' | 'unlock' | 'recover';

interface StartScreenProps {
  server: MemoryServer;
  initialMode: StartMode;
  initialUsername: string;
  onPending: (pending: PendingVault, username: string, recovering: boolean) => void;
  onOpen: (vault: OpenVault, milliseconds: number) => void;
}

interface ModeText {
  heading: string;
  action: string;
  busy: string;
  links: [StartMode, string][];
}

const MODES: Record<StartMode, ModeText> = {
  create: { heading: 'Create a vault', action: 'Continue', busy: 'Making your keys…', links: [['unlock', 'I have a vault']] },
  unlock: { heading: 'Unlock', action: 'Unlock', busy: 'Unlocking…', links: [['recover', 'Forgot password?'], ['create', 'New vault']] },
  recover: { heading: 'Recover', action: 'Continue', busy: 'Recovering…', links: [['unlock', 'Back']] },
};

type Errors = Partial<Record<'username' | 'recoveryKey' | 'password' | 'confirmation' | 'form', string | null>>;

export function StartScreen({ server, initialMode, initialUsername, onPending, onOpen }: StartScreenProps) {
  const [mode, setMode] = useState(initialMode);
  const [username, setUsername] = useState(initialUsername);
  const [recoveryKey, setRecoveryKey] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const { busy, run } = useTask();
  const text = MODES[mode];
  const choosingPassword = mode !== 'unlock';

  const changeMode = (next: StartMode) => {
    setMode(next);
    setPassword('');
    setConfirmation('');
    setErrors({});
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const name = cleanUsername(username);
    const found: Errors = choosingPassword
      ? {
          username: mode === 'create' ? usernameProblem(name) : null,
          password: passwordProblem(password),
          confirmation: password === confirmation ? null : 'The two passwords do not match.',
        }
      : {};
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;

    void run(async () => {
      try {
        if (mode === 'create') {
          onPending(await prepareVault(server, password), name, false);
        } else if (mode === 'unlock') {
          const started = performance.now();
          const vault = await unlockVault(server, name, password);
          onOpen(vault, performance.now() - started);
        } else {
          const pending = await prepareRecovery(server, name, recoveryKey, password);
          if (pending) onPending(pending, name, true);
          else setErrors({ recoveryKey: 'This key has a typing mistake. Check each group and try again.' });
        }
      } catch (error) {
        const wrong = mode === 'unlock' ? 'Wrong username or master password.' : 'Wrong username or recovery key.';
        setErrors({ form: isWrongCredentials(error) ? wrong : 'Something went wrong. Nothing was changed.' });
      }
    });
  };

  return (
    <>
      <h1>{text.heading}</h1>
      <form key={mode} onSubmit={submit} noValidate>
        <Field label="Username" value={username} onValue={setUsername} error={errors.username} autoFocus={username === ''}
          {...(mode === 'create' && { hint: 'Not your real name. Others can see if a username is taken.' })} />
        {mode === 'recover' && (
          <Field label="Recovery key" value={recoveryKey} onValue={setRecoveryKey} error={errors.recoveryKey}
            className="mono" />
        )}
        <Field label={mode === 'recover' ? 'New master password' : 'Master password'} type="password" value={password}
          onValue={setPassword} error={errors.password} autoFocus={mode === 'unlock' && username !== ''}
          {...(choosingPassword && { hint: `At least ${MIN_PASSWORD_LENGTH} characters.` })} />
        {choosingPassword && (
          <Field label="Repeat password" type="password" value={confirmation} onValue={setConfirmation} error={errors.confirmation} />
        )}
        {errors.form && <p className="error" role="alert">{errors.form}</p>}
        <button type="submit" className="primary" disabled={busy}>{busy ? text.busy : text.action}</button>
      </form>
      <nav aria-label="Other options">
        {text.links.map(([next, label]) => (
          <button key={next} type="button" disabled={busy} onClick={() => changeMode(next)}>{label}</button>
        ))}
      </nav>
    </>
  );
}
