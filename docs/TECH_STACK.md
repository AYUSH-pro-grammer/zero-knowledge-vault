# Technology choices

All choices are proposed. The recovery key (D07) needs no extra technology. None is approved until the project owner accepts D02, D03, D04 and D06 in the [decisions](DECISIONS.md).

| Layer | Requirement | Options | Choice | Trade-off |
|---|---|---|---|---|
| Frontend | Forms, search, and clear locked, loading and error states (F01 to F09) | React with Vite vs plain TypeScript | React with Vite, in TypeScript | More dependencies in a page that handles secrets, so each one needs review |
| Backend | Check every request's shape, size and ownership | Fastify vs Express | Fastify, in TypeScript | Smaller community than Express, but JSON Schema validation is built in |
| Database | Save details and file together, refuse outdated edits, delete an account completely | PostgreSQL vs SQLite | PostgreSQL | A separate server to run. SQLite is simpler but allows one writer at a time |
| File storage | Up to 10 MiB per encrypted file, 100 MiB per account | PostgreSQL vs object storage | PostgreSQL for v1 | Larger database and backups, but one transaction and one system |
| Encryption | Encrypt in the browser and detect changes (N01, N02) | Web Crypto vs libsodium.js | Web Crypto, AES-256-GCM | Built into browsers, but an IV must never repeat under one key |
| Password hashing | Make guessing the master password expensive | Argon2id through hash-wasm vs built-in PBKDF2 | Argon2id through hash-wasm | One extra dependency and a WebAssembly permission. PBKDF2 needs neither, but uses little memory, so guessing on graphics cards is cheaper |
| Testing | Prove F01 to F09 and N01 to N05 | Vitest and Playwright vs manual testing | Vitest and Playwright, added with the first code | Setup time, but N01 needs a repeatable network capture |
| Additional tools | Error tracking, analytics, email | Include vs do without | Do without | Less insight into problems, but nothing leaks to third parties |

## Evidence

### Sources checked on 2026-12-23

| Finding | Source | Used for |
|---|---|---|
| Argon2id minimum: 19 MiB memory, 2 passes, 1 lane | [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) | D03 |
| Argon2id second recommended option: 64 MiB, 3 passes, 4 lanes, 128-bit salt, 256-bit output | [RFC 9106, section 4](https://www.rfc-editor.org/rfc/rfc9106.html#section-4) | D03 |
| A password used alone needs at least 15 characters and a check against a blocklist | [NIST SP 800-63B-4, section 3.1.1.2](https://pages.nist.gov/800-63-4/sp800-63b.html#passwordver) | F01 |
| A saved recovery code needs at least 64 random bits, storage as a hash, an attempt limit, and replacement after use | [NIST SP 800-63B-4, saved recovery codes](https://pages.nist.gov/800-63-4/sp800-63b.html#savedrecovery) | D07 |
| Web Crypto offers AES-GCM and HKDF but does not list Argon2 | [MDN SubtleCrypto](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto) | D02, D03 |
| AES-GCM should use a 96-bit IV, never repeated under one key | [MDN AesGcmParams](https://developer.mozilla.org/en-US/docs/Web/API/AesGcmParams) | D02 |
| Attacks on three commercial password managers used swapped ciphertext and weakened password-hashing settings. Others abused recovery features that give an organisation a way in. The authors recommend authenticated encryption, key separation and a fixed list of safe settings | [Scarlata et al., USENIX Security 2026](https://www.usenix.org/conference/usenixsecurity26/presentation/scarlata) | D03, D04, D07 |
| hash-wasm 4.13.0 has an MIT licence and supports Argon2id | [hash-wasm](https://github.com/Daninet/hash-wasm) and the npm registry | D03 |
| Fastify validates requests with JSON Schema | [Fastify validation](https://fastify.dev/docs/latest/Reference/Validation-and-Serialization/) | D06 |
| PostgreSQL limits one stored value to 1 GB, far above 10 MiB | [PostgreSQL TOAST](https://www.postgresql.org/docs/current/storage-toast.html) | D06 |

### Experiment: does the key and encryption design work?

Two throwaway scripts built the design with invented data in Node.js 26.5 on an Apple M4 computer. They are not part of this project.

| Check | Result |
|---|---|
| Correct password opens the vault key; wrong password fails | Passed |
| Auth key, which the server receives, cannot open the vault key | Passed |
| Marker text does not appear in the encrypted record | Passed |
| Changed byte, wrong item, details used as a file, and wrong revision are all refused | Passed |
| 10 MiB file decrypts to identical bytes, with 28 bytes of overhead | Passed |
| Older record returned with its own old revision | **Accepted.** This confirms the "old or missing data" limit in the [architecture](ARCHITECTURE.md#threats) |

| Recovery key check | Result |
|---|---|
| Recovery key opens the vault key; a different one, or the right one under another account, fails | Passed |
| Recovery auth key, which the server receives, cannot open the vault key | Passed |
| After recovery, the new password opens an existing item without re-encrypting it | Passed |
| After recovery, the old master password and old recovery key are refused | Passed |
| All 1,736 single-character typing mistakes and all 52 neighbouring swaps in one sample key are caught | Passed |
| Old recovery key used with an old database copy | **Accepted.** This confirms the "old secrets" limit in the [architecture](ARCHITECTURE.md#threats) |

| Operation | Median of 11 runs |
|---|---|
| Argon2id, 64 MiB, 3 passes, 4 lanes | 23.8 ms |
| Encrypt 10 MiB | 2.5 ms |
| Decrypt 10 MiB | 2.3 ms |
| Decrypt 500 item details | 3.0 ms |

These times come from a fast computer using Node's built-in Argon2. They do not show that N03 is met.

### Prototype results on 2026-12-30

- **Automated tests:** 27 pass. They compare the password hashing with Node's separate implementation, change every byte of a record, and search everything sent to the stand-in server for secrets.
- **Do the tests catch mistakes?** Five deliberate faults, such as weaker hashing and a reusable recovery key, each made the tests fail.
- **Browser run:** create, save, lock, unlock, tamper and recover all worked in one Chromium-based browser. Sign-up and saving were done by keyboard alone. The 10-minute lock was checked by triggering its timer early. The page sent no requests after loading.
- **Unlock time in that browser:** median 108 ms over 11 runs, slowest 126 ms, on an Apple M4 computer with one saved item.

### Untested assumptions
- Argon2id in browser WebAssembly is fast enough on a mid-range laptop or phone. Expect it to be slower than the figures above.
- Safari and Firefox run the design.
- People will save the recovery key somewhere safe and can type its 56 characters when they need it.
- React, Fastify and PostgreSQL suit the team's experience.

## When to reconsider
- Argon2id takes more than 2 seconds on the slowest device we support: revisit D03.
- Files need to exceed 10 MiB, or the database becomes slow to back up: revisit D06.
- Users need protection from malicious server code: revisit the web app choice in D06.
