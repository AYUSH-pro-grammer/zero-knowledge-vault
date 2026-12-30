# Privacy-First, Zero-Knowledge Document & Credential Vault

Students keep ID scans, certificates and passwords in email, chat, cloud folders and notes, where the provider, or anyone who breaches it, may be able to read them. This project is a web vault that encrypts documents and credentials in the browser before upload. The server stores data it cannot read.

**What "zero-knowledge" means here:** the server never receives the master password, the recovery key, the encryption keys, or readable vault contents. It does not mean zero-knowledge proofs, and it does not mean the server learns nothing: it still sees usernames, item counts, sizes and access times. A server altered to send malicious code could also capture the master password. See [what the vault does not protect against](docs/ARCHITECTURE.md#threats).

**If you forget the master password:** a recovery key, shown once at sign-up, lets you set a new one. If you lose both, nobody can open the vault, including the people running it.

## Start here

1. Read the [requirements summary](docs/FUNCTIONAL_AND_NON_FUNCTIONAL.md), the [detailed requirements](docs/REQUIREMENTS.md) and the [roadmap](docs/ROADMAP.md).
2. Read the [architecture](docs/ARCHITECTURE.md), the [technology choices](docs/TECH_STACK.md) and the [engineering practices](docs/BEST_PRACTICES.md).
3. Check the [decisions](docs/DECISIONS.md). Those marked "proposed" still need the project owner's approval.
4. If you use a coding assistant, give it the [AI context](AI_CONTEXT.md) and [agent instructions](AGENTS.md). Record each session in the [progress log](docs/PROGRESS.md).
5. In a fresh project folder, review the eleven files for private information. Run these commands one at a time. Stop before committing if the staged list differs from what you intended.

```sh
git init
git add README.md AI_CONTEXT.md AGENTS.md docs/*.md
git status
git commit -m "Document project scope and AI instructions"
git log -1 --oneline
```

## Project status

Only the documents are ready. There is no application to install or run, so do not store real passwords or documents with this project. Tested installation and run commands will be added when the first release works.
