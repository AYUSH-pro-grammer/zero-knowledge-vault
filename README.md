# Privacy-First, Zero-Knowledge Document & Credential Vault

Students keep ID scans, certificates and passwords in email, chat, cloud folders and notes, where the provider, or anyone who breaches it, may be able to read them. This project is a web vault that encrypts documents and credentials in the browser before upload. The server stores data it cannot read.

**What "zero-knowledge" means here:** the server never receives the master password, the recovery key, the encryption keys, or readable vault contents. It does not mean zero-knowledge proofs, and it does not mean the server learns nothing: it still sees usernames, item counts, sizes and access times. A server altered to send malicious code could also capture the master password. See [what the vault does not protect against](docs/ARCHITECTURE.md#threats).

**If you forget the master password:** a recovery key, shown once at sign-up, lets you set a new one. If you lose both, nobody can open the vault, including the people running it.

## Start here

1. Read the [requirements summary](docs/FUNCTIONAL_AND_NON_FUNCTIONAL.md), the [detailed requirements](docs/REQUIREMENTS.md) and the [roadmap](docs/ROADMAP.md).
2. Read the [architecture](docs/ARCHITECTURE.md), the [technology choices](docs/TECH_STACK.md) and the [engineering practices](docs/BEST_PRACTICES.md).
3. Check the [decisions](docs/DECISIONS.md). Those marked "proposed" still need the project owner's approval.
4. If you use a coding assistant, give it the [AI context](AI_CONTEXT.md) and [agent instructions](AGENTS.md). Record each session in the [progress log](docs/PROGRESS.md).
5. After changing a document, review it for private information. Run these commands one at a time, with your own commit message. Stop before committing if the staged list differs from what you intended.

```sh
git add README.md AI_CONTEXT.md AGENTS.md .gitignore docs/*.md web
git status
git commit -m "Describe what changed"
git push
```

## Project status

There is a small browser prototype in `web/`. You can create a vault, save a login, lock, unlock and recover with a recovery key. The encryption is real, but there is no server yet: a stand-in keeps the encrypted data in memory, so reloading the page erases everything.

**Do not use it for real passwords or documents.** Document storage, editing, deleting, attempt limits and the real server are not built.

## Run the prototype

You need Node.js 24 or later. Run these commands one at a time, then open the address the last one prints.

```sh
cd web
npm ci
npm test
npm run dev
```

Open "What the server sees" at the bottom of the page to compare what is stored with what you typed. "Tamper" changes one stored byte, and the page should then refuse to show that item.
