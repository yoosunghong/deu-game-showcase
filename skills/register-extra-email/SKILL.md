---
name: register-extra-email
description: Register or remove a specific non-school email eligible for signup in the DEU game showcase.
---

# Register an extra email

Use this workflow for an explicitly authorized email address in the DEU game showcase repository. Normalize the full address to lowercase and check its format. Add or remove the same exact address in `EXTRA_EMAILS` in `docs/js/config.js` and the list in `member()` in `firestore.rules`. Do not allow an entire external domain. Email verification remains required. Both lists are public in the deployed code and rules.

Check that the address can create a profile only after verification, and that unregistered addresses remain rejected; run `npm test` and `node tools/stamp.mjs`, then `node tools/stamp.mjs --check`. Update tests when the allowed addresses change. Deploy Firestore rules and publish the site only when authorized and credentials are available; otherwise report that local registration is not yet live. Firestore rules must be deployed together with the site change.
