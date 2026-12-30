# Project context

- Users and problem: Students keep sensitive documents and passwords in services whose provider, or anyone who breaches it, may be able to read them.
- First release: Create a vault, save a credential and a document, lock it, then unlock and retrieve both. A recovery key can replace a forgotten master password. Full list: F01 to F09.
- Approved technologies: The prototype uses TypeScript, React, Web Crypto and Argon2id. A recovery key in v1 is accepted (D07). The full proposal, still awaiting formal approval, is TypeScript, React, Fastify, PostgreSQL, Web Crypto and Argon2id. See D02, D03 and D06 in [decisions](docs/DECISIONS.md).
- Current task: Extend the browser prototype in `web/` one roadmap step at a time. It covers F01, F02, F03, F07 and F09 with an in-memory stand-in for the server. Ask before starting the backend.
- Out of scope: Changing the master password or recovery key while signed in, sharing, second factor, export, autofill, mobile apps and document preview.
- Open question: Does the project owner accept the proposed design and technologies? See D02, D03, D04 and D06 in [decisions](docs/DECISIONS.md).

Read [progress](docs/PROGRESS.md) and [requirements](docs/REQUIREMENTS.md). Before editing, restate the task and flag missing information. Refresh this brief when priorities change.
