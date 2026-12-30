# Roadmap

## Foundation
- [ ] Interview at least five students and update the assumptions in the [requirements](REQUIREMENTS.md). Ask how they would store a recovery key.
- [ ] Agree on users, requirements and release boundaries.
- [ ] Review data design and technology trade-offs. Accept or change D02, D03, D04 and D06.
- [x] Commit all eleven Markdown files and verify the commit.

## First release

Build in this order. Each step ends with something to show.

**Now:** the prototype in `web/` covers the browser side of steps 1 to 4 in part. Still needed for step 1: tests in Safari and Firefox, and timing on a mid-range laptop and a phone. Steps 2 to 4 still need the real server, and step 3 needs search, editing and deleting.

1. **Prove the browser encryption:** run the D03 and D04 checks in all four browsers and time Argon2id on a mid-range laptop and a phone. Stop and revisit D03 if it takes more than 2 seconds.
2. **Open and close a vault:** F01, F02 and F07.
3. **Credentials:** F03, F05 and F06.
4. **Recovery:** F09, checked with saved credentials.
5. **Documents:** F04, plus document download in F05.
6. **Finish:** F08, then measure N01 to N05.

**Demonstration that proves it works:** create a vault, save a credential and a document that contain marker text, lock, unlock in a different browser, and download an identical file. Recover the vault with the recovery key and show that the old password no longer works. Then search the captured requests, database dump and server logs for the marker text and recovery keys and find nothing.

## Later versions

| Feature | User benefit | Evidence needed to prioritise it |
|---|---|---|
| Change the master password or replace the recovery key while signed in | Respond to a lost recovery key, or a password someone may have seen | None. Do this first after v1. |
| Encrypted export | Keep an independent backup | Users ask how to leave or back up |
| Second factor | A stolen master password is not enough to sign in | v1 is stable and used with more than one device |
| Sharing | Give family or teammates one item | Users describe real sharing needs, and there is a safe way to verify other people's keys |
| Signed desktop app or extension | Less trust in code sent by the server | Users or reviewers find the web app risk unacceptable |
