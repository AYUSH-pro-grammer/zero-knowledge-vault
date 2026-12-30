# Functional and non-functional requirements

**Project:** Privacy-First, Zero-Knowledge Document & Credential Vault

This is a short summary. The [detailed requirements](REQUIREMENTS.md) add user stories, acceptance tests and failure cases. If the two ever differ, the detailed version is correct.

**Status:** a browser prototype without a real server covers F01, F02, F03, F07 and F09, and can list, show and copy saved logins for F05. F04, F06 and F08 are not built. The gaps are in the [progress log](PROGRESS.md). N01 to N05 have not been formally measured.

## Functional requirements

These describe what the system does.

| ID | Requirement | Description |
|---|---|---|
| F01 | Create a vault | The user signs up with a username and a master password of at least 15 characters. The app shows a recovery key once, and the user confirms they saved it. |
| F02 | Unlock the vault | The user enters the correct username and master password to see their items. After 10 failed attempts in 15 minutes, the app refuses more until that time has passed. |
| F03 | Save a credential | The user saves a title, username, password, website and notes. The browser encrypts them before upload. |
| F04 | Store a document | The user uploads a file of up to 10 MiB with a title and notes. The browser encrypts the file and its name before upload. |
| F05 | Find and use an item | The user searches their items, reveals or copies a password, and downloads a document identical to the original. |
| F06 | Edit or delete an item | The user changes an item's details or deletes it. The app refuses an edit if the item has changed on another device. |
| F07 | Lock the vault | The vault locks when the user selects Lock, reloads the page or does nothing for 10 minutes. |
| F08 | Delete the account | After re-entering the master password, the user deletes their account and all its data from the live database. |
| F09 | Recover the vault | A user who forgot the master password sets a new one with the recovery key and keeps all their items. |

## Non-functional requirements

These describe how well the system must work.

| ID | Quality | Target | How it will be tested |
|---|---|---|---|
| N01 | Confidentiality | The server never receives readable vault content, the master password, the recovery key or an encryption key. | Search network requests, a database dump and server logs for known marker text and the recovery keys. Expect no matches. |
| N02 | Integrity | The app refuses every altered or misplaced record. | Change a byte, swap records and change a revision number. Expect no contents to be shown. |
| N03 | Speed | The vault unlocks and lists 500 items within 3 seconds in 95% of runs. | Time 20 runs on a mid-range laptop. |
| N04 | Accessibility | Every function works by keyboard, aiming for WCAG 2.2 AA. | One manual keyboard run and one automated scan with no critical issues. |
| N05 | Privacy | The app has no analytics, adverts or third-party requests, and never asks for an email address or real name. | Capture network traffic. Expect requests to the app's own address only. |
