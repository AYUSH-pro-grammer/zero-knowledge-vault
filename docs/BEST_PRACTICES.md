# Engineering practices

- **Naming and modules:** only `web/src/crypto/` may call Web Crypto or Argon2id. Its functions say what they do, such as `sealDetails` and `openDetails`. Encrypted values use their own type, `SealedRecord`, so the compiler rejects readable data passed to an upload function.
- **Validation:** the browser checks what the user typed, because the server cannot read it. The server checks everything it can see: session, ownership, sizes, IV length, format version, revision and account limits.
- **Secrets:** keep server credentials outside Git. Never put a master password, recovery key, encryption key or readable vault content in logs, errors, URLs, browser storage or test snapshots.
- **Interface states:** every screen handles loading, empty, error and retry. The item list also handles "could not be verified". Say "Encrypted and saved" only after the server confirms.
- **Tests:** for each requirement, test success, invalid input and denied access where relevant. For each encryption change, also test a changed byte, a swapped record, a wrong revision and a used recovery key.
- **Dependencies:** every browser package can reach the user's secrets. Record why it is needed, pin its version and commit the lock file.
- **Wording:** describe the vault as "encrypted in your browser". Do not write "unhackable", "completely anonymous" or "we can never access your data".
- **Review:** check staged changes and explain any AI-generated code before committing. Changes in `web/src/crypto/` need a second person to review them.

## Verification

No lint, test or build commands exist yet. Until then:

1. Run the placeholder check in [AGENTS.md](../AGENTS.md).
2. Open every document link.
3. Check that limits and IDs match in the [requirements](REQUIREMENTS.md), [architecture](ARCHITECTURE.md) and [decisions](DECISIONS.md).
