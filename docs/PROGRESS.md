# Progress log

Add the newest entry first. Keep planned work separate from completed work.

## 2026-12-30: Put the documents on GitHub
- Completed: all eleven Markdown files committed and pushed to a private GitHub repository. A short requirements summary was added on 2026-12-23.
- Evidence: commit `bb74b0e`. The commit on GitHub matches the local one.
- Still untested: everything listed in the entries below.
- Blocker: D02, D03, D04 and D06 are still proposed. The project owner can accept or change them.
- Next action: the project owner reviews those four decisions.
- Related decisions: none changed.

## 2026-12-23: Add a recovery key to v1
- Completed: recovery key added as F09, with changes to sign-up, keys, API, data model, threats and roadmap. D07 replaces D05.
- Evidence: the recovery checks and the NIST source are in [technology choices](TECH_STACK.md). Nothing is committed yet.
- Still untested: whether students will save the key safely, plus everything listed in the entry below.
- Blocker: D02, D03, D04 and D06 are still proposed. The project owner can accept or change them.
- Next action: the project owner reviews those four decisions.
- Related decisions: D07 accepted. D05 superseded.

## 2026-12-23: Draft all project documents
- Completed: first draft of all ten documents for the zero-knowledge vault. Security sources checked and a throwaway encryption experiment run.
- Evidence: experiment results and source links are in [technology choices](TECH_STACK.md). Nothing is committed yet.
- Still untested: every student-need assumption, Argon2id speed in a browser, behaviour across browsers, and N01 to N05. No application exists.
- Blocker: can v1 ship without master password recovery? The project owner decides, ideally after student interviews.
- Next action: the project owner reviews the proposed decisions and marks each one accepted or changed.
- Related decisions: D01 accepted. D02 to D06 proposed.
