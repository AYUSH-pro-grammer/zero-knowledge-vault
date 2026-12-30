# Instructions for coding assistants

Read README.md, AI_CONTEXT.md, docs/PROGRESS.md and the relevant design documents. Inspect existing files. If instructions conflict, explain the conflict and ask for clarification.

- Plan substantial changes before editing. Stay within the requested scope.
- Preserve existing conventions and unrelated work. Ask before changing the stack or adding dependencies.
- Never include secrets or personal data in examples or commits. Do not force-push or perform destructive operations.
- Run relevant checks. Report changed files, results and anything untested.
- Propose updates to decisions and progress when the work changes them.

## Rules for this project

- Never send, log or store a master password, recovery key, encryption key or readable vault content outside the browser's memory. This includes error messages, analytics and test output. The one exception is the copy of the recovery key that the user chooses to save.
- Do not write new cryptographic algorithms. Ask before changing anything covered by D02, D03, D04 or D07 in docs/DECISIONS.md.
- Do not claim more protection than the threats section of docs/ARCHITECTURE.md allows.
- Use invented test data only, never real documents or passwords.

## Project-specific checks

For the code, run these from `web/`. All must pass:

```sh
npm test
npm run build
```

`npm run build` also checks types. For the documents, run this from the project root. It finds unfilled bracketed prompts and should print nothing:

```sh
grep -rnE '\[[^] ][^]]+\]([^(]|$)' --include='*.md' --exclude=AGENTS.md --exclude-dir=node_modules .
```
