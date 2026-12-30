import { useState } from 'react';

/** Runs one slow action at a time. Password hashing blocks the page, so "busy" is given time to appear first. */
export function useTask() {
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<void>): Promise<void> => {
    if (busy) return;
    setBusy(true);
    await new Promise((resolve) => setTimeout(resolve, 30));
    try {
      await action();
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}
