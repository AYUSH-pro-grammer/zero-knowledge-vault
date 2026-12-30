# Requirements

## Problem

**User:** a student who needs the same few sensitive files and logins on more than one device, such as an ID scan, a certificate or a university password.

**Current workaround (assumption):** they email files to themselves, or keep them in chats, cloud folders and notes apps. The provider can often read what is stored there, and one stolen account can expose everything.

**Frequency and impact (assumption):** retrieval is occasional, but a leak could lead to identity fraud or stolen accounts.

**Observations:** none collected yet. Interview at least five students before treating the assumptions above as facts.

## Functional requirements

### F01: Create a vault
- As a new user, I want to create a vault with a username and master password so that only I can read what I store.
- Given an unused username and an acceptable master password, when I save the recovery key that is shown once and type two of its groups to confirm, then an empty, unlocked vault opens.
- Failure case: a master password that is under 15 characters, on the bundled common-password list, or different from its confirmation shows a field error and sends nothing. Without the recovery key confirmation, no account is created. A taken username shows a field error and creates no account; choosing another keeps the same recovery key.

### F02: Unlock the vault
- As a vault owner, I want to unlock my vault in any supported browser so that I can reach my items.
- Given an existing vault, when I enter the correct username and master password, then my item list appears.
- Failure case: a wrong username and a wrong password show the same message. After 10 failed attempts for one username in 15 minutes, further attempts are refused until the 15 minutes pass.

### F03: Save a credential
- As a vault owner, I want to save a title, username, password, website and notes so that I do not have to remember them.
- Given an unlocked vault, when I save a credential, then it appears in the list and is still there after locking and unlocking.
- Failure case: a missing title shows a field error and sends nothing. If the network fails, the form keeps what I typed and offers a retry.

### F04: Store a document
- As a vault owner, I want to store a file with a title and notes so that I can retrieve it later.
- Given an unlocked vault and a file of up to 10 MiB, when I save it, then the file, its name and its title are encrypted in the browser and the document appears in the list.
- Failure case: a larger file, or one that would take the account over 100 MiB or 500 items, is refused with the reason. An interrupted upload creates no item.

### F05: Find and use an item
- As a vault owner, I want to search my items, then reveal or copy a password or download a document, so that I can use what I stored.
- Given an unlocked vault, when I type part of a title, username, website or file name, then only matching items are listed. A downloaded document is identical to the original file.
- Failure case: an item that fails its integrity check shows "This item could not be verified" and none of its contents. Other items still work.

### F06: Edit or delete an item
- As a vault owner, I want to edit an item's details or delete it so that my vault stays correct.
- Given an unlocked vault, when I save an edit or confirm a deletion, then the list shows the change. A stored file cannot be replaced: delete the document and add a new one.
- Failure case: if the item changed on another device, my edit is refused, nothing is overwritten, and I can copy my text before loading the newer version.

### F07: Lock the vault
- As a vault owner, I want the vault to lock when I choose, or when I walk away, so that others cannot read it on my device.
- Given an unlocked vault, when I select Lock, reload the page, or do nothing for 10 minutes, then the contents leave the page and the master password is needed again.
- Failure case: if the network is down, the vault still locks on the device. The server session then ends at its 12-hour limit.

### F08: Delete the account
- As a vault owner, I want to delete my account so that the service no longer holds my data.
- Given an unlocked vault, when I re-enter my master password and confirm, then my account, sessions, items and files are deleted from the live database.
- Failure case: a wrong master password deletes nothing.

### F09: Recover the vault
- As a vault owner who forgot the master password, I want to set a new one with my recovery key so that I do not lose my items.
- Given an existing vault, when I enter my username, recovery key and an acceptable new master password, and confirm that I saved the new recovery key, then the vault opens with all my items. The old master password and old recovery key stop working, and other devices are signed out.
- Failure case: a mistyped recovery key is caught before anything is sent. A wrong username and a wrong recovery key show the same message and change nothing, with the same attempt limit as F02. If the connection drops at the last step, the app tells me to keep both recovery keys until I have unlocked the vault.

## Quality and access

| ID | Target | How it is measured |
|---|---|---|
| N01 Confidentiality | No readable vault content, master password, recovery key or encryption key reaches the server | Run F01 to F09 with unique marker values in every field and file. Search captured requests, a database dump and server logs for the markers and both recovery keys. Expect zero matches. |
| N02 Integrity | Every altered or misplaced record is refused | Change a byte, swap two items, swap details with a file, and change a revision number. Expect no contents to be shown in any case. |
| N03 Speed | Unlock and list 500 items of about 1 KiB each within 3 seconds in 95% of runs | 20 runs in a current browser on a named mid-range laptop, with the server on the same network. |
| N04 Accessibility | F01 to F09 work by keyboard, aiming for WCAG 2.2 AA | One manual keyboard run and one automated scan with no critical issues. |
| N05 Privacy | No analytics, adverts or third-party requests. No email address or real name requested. | Capture network traffic during F01 to F09. Expect requests to the app's own origin only. |

**Access:** only the account owner can read, change or delete their items. There is no administrator view of vault contents. Test this with two accounts: B requests, edits, downloads and deletes A's items by ID and gets "not found" each time. B's recovery key is refused for A's username. Requests without a session are refused.

## Scope

- **Required for v1:** F01 to F09 and N01 to N05, for one owner per vault, in current versions of Chrome, Firefox, Safari and Edge.
- **Deferred:**
  - Changing the master password or replacing the recovery key while signed in: first in line after v1. Until then, recovery (F09) replaces both, but only for someone who still has the recovery key.
  - Sharing: it needs a safe way to verify other people's keys.
  - Second factor, encrypted export, autofill, mobile apps and document preview: useful, but not needed to prove the core journey.
