# Architecture and data

This is the design for v1. The prototype in `web/` implements the keys and the browser side. A class in `web/src/vault/server.ts` stands in for the API and database.

## User journey
A student wants an ID scan to be safe but reachable → unlocks the vault, picks the file and adds a title → the browser encrypts and uploads it, then shows "Encrypted and saved" → weeks later, on another device, they unlock, search by title and download the original file.

## Keys

```text
master password + random 16-byte salt
  └─ Argon2id → master key                     browser memory only
       ├─ HKDF "vault/auth/v1" → auth key      sent over HTTPS to sign in;
       │                                       server stores only its SHA-256 hash
       └─ HKDF "vault/wrap/v1" → wrapping key  browser memory only;
                                               encrypts the vault key

recovery key (random 256-bit)                  shown once, kept by the user
  ├─ HKDF "vault/recovery-auth/v1"
  │    → recovery auth key                     sent over HTTPS to recover;
  │                                            server stores only its SHA-256 hash
  └─ HKDF "vault/recovery-wrap/v1"
       → recovery wrapping key                 browser memory only;
                                               encrypts a second copy of the vault key

random 256-bit vault key → AES-256-GCM → item details and files
```

- The server stores two encrypted ("wrapped") copies of the vault key: one opened by the master password, one by the recovery key. It cannot work out either wrapping key from the auth keys it receives.
- The recovery key is shown as 14 groups of four letters and digits. The last few characters are a checksum, so the browser catches typing mistakes. It needs no Argon2id because it is random and too long to guess.
- Every encryption uses a new random 96-bit IV.
- Each encrypted record is bound to its account ID, item ID, part (details or file), revision and format version. If the server returns it in a different place, decryption fails. A file's revision is always 1 because files are never edited.
- Each wrapped copy of the vault key is bound to the account ID, its purpose (master or recovery) and the format version in the same way.
- The master password is converted to one standard Unicode form (NFKC) first, so the same characters work on every device.
- Argon2id settings are fixed in the browser code as version 1. The server stores the version number, and the browser refuses any version it does not know, so the server cannot ask for weaker settings.

## Request path
1. Client: validates the form, encrypts, then sends. Screens show progress while deriving keys, encrypting and uploading. Errors keep the user's input.
2. API: every route except the first five below needs a session. The server checks the session, ownership, sizes, IV length, format version and account limits. It cannot check the contents, because it cannot read them.
3. Storage: details and file are saved in one transaction, so a failed upload leaves nothing behind.
4. Response: encrypted data or a plain error code. Item IDs are created in the browser, so a repeated save cannot create a duplicate. If a retry reports that the ID exists, the client reloads the list.

| Method and path | Purpose | Main failures |
|---|---|---|
| `POST /api/accounts` | Create account and session (F01) | 409 username taken |
| `POST /api/auth/params` | Get salt and settings version for a username (F02) | 404 unknown username, 429 too many attempts |
| `POST /api/sessions` | Sign in, receive account ID and wrapped vault key (F02) | 401 wrong auth key, 429 too many attempts |
| `POST /api/recovery/start` | Send the recovery auth key, receive account ID and recovery copy of the vault key (F09) | 401 wrong username or key, 429 too many attempts |
| `POST /api/recovery/complete` | Send the recovery auth key again with the new salt, auth keys and wrapped copies. Receive a new session (F09) | 401 wrong or already used key, 429 too many attempts |
| `DELETE /api/sessions/current` | End the session when locking (F07) | 401 no session |
| `GET /api/items` | Get all encrypted details for the account (F05) | 401 no session |
| `POST /api/items` | Save details and an optional file (F03, F04) | 409 ID exists, 413 file or account limit exceeded |
| `GET /api/items/:id/file` | Download an encrypted file (F05) | 404 missing or not yours |
| `PUT /api/items/:id` | Replace details, sending the expected revision (F06) | 404 missing or not yours, 409 changed elsewhere |
| `DELETE /api/items/:id` | Delete, sending the expected revision (F06) | 404 missing or not yours, 409 changed elsewhere |
| `DELETE /api/accounts/current` | Delete everything, sending the auth key again (F08) | 401 wrong auth key |

**Sessions:** a random token in an `HttpOnly`, `Secure`, `SameSite=Strict` cookie, valid for up to 12 hours. The server stores only the token's hash and checks the `Origin` header on every change. Reloading the page loses the keys, so the user unlocks again and gets a new session.

**Recovery:** the browser opens the vault key with the recovery key, creates a new recovery key, and wraps the vault key again for the new password and new recovery key. The server replaces all the old values and deletes every session in one transaction, and only if the old recovery key is still the current one. Until that succeeds, the old recovery key keeps working. Other devices lock at their next request. Items are not re-encrypted.

**Browser rules:** a content security policy allows scripts from the app's own origin only, plus the WebAssembly permission Argon2id needs. Documents are downloaded, not displayed, so a malicious file cannot run inside the vault page.

## Data model

| Entity | Primary key | Foreign keys | Constraints |
|---|---|---|---|
| `accounts` | `id` (UUID made in the browser) | none | `username` unique, 3 to 32 characters; `salt`, `kdf_version`, `auth_key_hash`, `wrapped_vault_key`, `recovery_auth_hash` and `recovery_wrapped_vault_key` required |
| `sessions` | `token_hash` | `account_id` → `accounts` | `expires_at` required |
| `items` | `id` (UUID made in the browser) | `account_id` → `accounts` | `revision` at least 1; encrypted `details` required, up to 64 KiB; `updated_at` required |
| `item_files` | `item_id` | `item_id` → `items` | encrypted `content` required, up to 10 MiB plus 28 bytes of IV and tag |

- One account has many sessions and many items. An item has no file (a credential) or one file (a document). Deleting a parent row deletes its children.
- Titles, usernames, websites, notes and file names are all inside `details`, so search runs in the browser.
- **Simultaneous edits:** the browser encrypts an edit for the next revision and sends the revision it started from. The update succeeds only if that is still the stored revision. Otherwise the server returns 409 and changes nothing.
- **Simultaneous uploads:** saving an item locks the account row while limits are checked, so two uploads cannot both slip under the 100 MiB or 500-item limit.

## Threats

| Situation | Result |
|---|---|
| Database or backup is stolen | Contents stay encrypted. The thief can still guess master passwords offline, so strength matters. Argon2id makes each guess expensive. The recovery key is too long to guess. |
| Server operator looks at the data | Sees usernames, IP addresses, item counts, which items have files, sizes and times. Sees no contents, titles or file names. |
| Server alters or swaps stored records | The browser detects it and refuses the item. |
| Server asks for weaker Argon2id settings | The browser refuses. |

**Not protected:**
- **Malicious code from the server.** A web app runs whatever its server sends, so a compromised server could deliver code that captures the master password. A signed desktop app or extension would reduce this risk.
- **Old or missing data.** The server could return a complete older copy of an item, or hide one. The browser cannot tell in v1.
- **A compromised device**, including malicious browser extensions, screen capture and clipboard history.
- **A stolen recovery key.** Anyone who has it and the username can open the vault and lock the owner out. The app holds no email address, so it cannot warn the owner. Keep the key offline and away from the username.
- **Losing both the master password and the recovery key.** Nobody can open the vault.
- **Old secrets with an old database copy.** Recovery does not change the vault key. Someone with an earlier database copy and the old master password or old recovery key can still open the vault key.
- **Username privacy.** Sign-up has to say when a name is taken, so usernames can be discovered. The form advises against using a real name.
