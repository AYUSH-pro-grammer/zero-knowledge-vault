# Decision log

Copy a section for each significant decision. Keep previous entries when a decision changes.

## D01: Build a document and credential vault, documents first
- Date and owner: 2026-12-23, project owner
- Status: accepted
- Context: the templates needed one project and a clear stopping point.
- Alternatives: a campus maintenance tracker, study group finder, lost and found, or club event sign-up. Building the app straight away.
- Choice and reason: the owner chose a privacy-first, zero-knowledge vault, and chose to complete the documents before any code.
- Consequences: security claims can be reviewed while they are cheap to change. Nothing can be demonstrated yet.
- Revisit when: the documents are approved and committed.

## D02: Encrypt in the browser with a wrapped random vault key
- Date and owner: 2026-12-23, project owner
- Status: proposed. Used in the prototype.
- Context: N01 says the server must never be able to read vault contents.
- Alternatives: encrypt on the server, which would see the contents. Encrypt items directly with a key made from the master password, which would force re-encryption of everything when the password changes.
- Choice and reason: a random vault key encrypts items with AES-256-GCM. A key made from the master password encrypts only the vault key. The experiment in [technology choices](TECH_STACK.md) confirmed that the auth key sent to the server cannot open the vault key.
- Consequences: setting a new master password or recovering a vault does not mean re-encrypting items. The server cannot search, preview or virus-scan contents.
- Revisit when: sharing is planned, because it needs a separate key for each item.

## D03: Fix Argon2id settings in the browser code
- Date and owner: 2026-12-23, project owner
- Status: proposed. Used in the prototype.
- Context: a stolen database lets an attacker guess master passwords offline. Researchers also attacked real password managers by having the server send weaker settings.
- Alternatives: PBKDF2, which is built into browsers but uses little memory. Letting the server choose the settings.
- Choice and reason: Argon2id with 64 MiB, 3 passes and 4 lanes, the second option recommended by RFC 9106 and above the OWASP minimum. The browser accepts only settings versions it already knows. The server stores a plain SHA-256 hash of the auth key, because each guess already costs the attacker a full Argon2id run.
- Consequences: each guess is expensive, and so is each unlock. It adds the hash-wasm dependency. Unlocking took about 108 ms in one browser on a fast computer. Slower devices are untested.
- Revisit when: Argon2id takes more than 2 seconds on the slowest supported device.

## D04: Bind every encrypted record to its place
- Date and owner: 2026-12-23, project owner
- Status: proposed. Used in the prototype.
- Context: N02 requires the browser to notice if the server swaps or alters records. Researchers found swapping attacks on real password managers.
- Alternatives: encryption alone, which detects changed bytes but not swapped records. A separate key for each field, which is stronger but more complex.
- Choice and reason: authenticate the account ID, item ID, part, revision and format version with every record. Each item's details are encrypted as one unit, so fields cannot be swapped. The experiment refused every altered or misplaced record.
- Consequences: item IDs must be created in the browser. A complete older copy is still accepted.
- Revisit when: detecting old copies becomes a requirement, or sharing is planned.

## D05: Ship v1 without master password recovery
- Date and owner: 2026-12-23, project owner
- Status: superseded by D07 on 2026-12-23. It was proposed and never accepted.
- Context: the server cannot reset a password it never sees, so forgetting it means losing the vault.
- Alternatives: a random recovery key shown once at sign-up. Recovery held by the server, which would break N01.
- Choice and reason: leave recovery out, warn clearly at sign-up and require confirmation. This keeps one way into the vault and a smaller first release.
- Consequences: simpler to build and check, but one forgotten password loses everything. Users should keep their original documents.
- Revisit when: student interviews show people would not accept this risk. In that case, move the recovery key into v1.

## D06: Build a TypeScript web app on Fastify and PostgreSQL
- Date and owner: 2026-12-23, project owner
- Status: proposed. The prototype uses the TypeScript and React part. Fastify and PostgreSQL have not been started.
- Context: students need access from different devices, and details and files must be saved together.
- Alternatives: a signed desktop app or browser extension, which is harder for the server to tamper with but slower to build and distribute. Express, SQLite and object storage are compared in [technology choices](TECH_STACK.md).
- Choice and reason: a web app needs no installation, one language covers both sides, and PostgreSQL stores details and files in one transaction.
- Consequences: users must trust the server to deliver honest code. The README and the app must say so.
- Revisit when: users need protection from a compromised server, or files outgrow the database.

## D07: Add a recovery key to v1
- Date and owner: 2026-12-23, project owner
- Status: accepted. It replaces D05. The key design below depends on D02, which is still proposed.
- Context: the server cannot reset a password it never sees, so without recovery one forgotten password loses everything.
- Alternatives: no recovery (D05). Recovery by email or an administrator, which would give the server or another person a way in and break N01.
- Choice and reason: the browser creates a random 256-bit recovery key, shows it once, and uses it to encrypt a second copy of the vault key. It works once and is then replaced, is stored on the server only as a hash, and has an attempt limit, in line with NIST guidance on saved recovery codes. The experiment in [technology choices](TECH_STACK.md) confirmed the design.
- Consequences: a forgotten password is no longer fatal, but the vault has a second way in that the user must protect. Sign-up gains a step, and v1 gains one screen and two API routes. NIST also expects the owner to be notified when a recovery code is replaced. The app has no contact address, so it cannot do this outside the vault.
- Revisit when: people in interviews skip or lose the key, or an optional contact address is considered.
