# Security Spec — MovieVerse Viewer Analytics

## Data Invariants
1. Every document in `/analyticsEvents/{eventId}` is anonymous (no name, email, phone, IP, or account ID).
2. One event document per unique anonymous `visitorId` per UTC calendar day: `eventId == date + "_" + visitorId`.
3. Every `analyticsEvents` write must contain exactly `date`, `week`, `month`, `page`, `device`, `visitorId`, and `createdAt` (`request.time`). No extra shadow fields are permitted.
4. Public visitors can only `create` valid daily check-in records; they cannot `get`, `list`, `update`, or `delete` any analytics document.
5. Only the verified owner (`chikele2010@gmail.com` with `email_verified == true`) or an entry in `/admins/{uid}` can `get`, `list`, or `delete` analytics records.
6. `/admins/{uid}` cannot be created, modified, or deleted by client SDKs (no privilege escalation).
7. All other paths are denied by default.

## Dirty Dozen Adversarial Payloads
1. **Shadow field on create:** valid event plus `isAdmin: true` -> DENIED (`hasOnly`).
2. **Oversized document ID:** 150-char `eventId` -> DENIED (`isValidId`).
3. **Invalid ID characters:** `eventId` with spaces/dots/slashes -> DENIED (`isValidId`).
4. **Mismatched dedup ID:** `eventId = "2026-12-26_fake"` when `visitorId = "mv_1234"` -> DENIED.
5. **Client-forged timestamp:** `createdAt` set to past/future client date instead of `request.time` -> DENIED.
6. **Bad date format:** `date = "12/26/2026"` -> DENIED (regex).
7. **Bad device enum:** `device = "toaster"` -> DENIED (allowlist).
8. **Oversized page string:** 200-char `page` -> DENIED (`size() <= 80`).
9. **Public read/scrape attempt:** unauthenticated or non-admin user runs `getDocs(collection(db, "analyticsEvents"))` -> DENIED (`isAdmin()`).
10. **Spoofed unverified admin email:** `email = "chikele2010@gmail.com"` with `email_verified = false` -> DENIED.
11. **Public update/tamper attempt:** modifying `device` or `date` on existing event -> DENIED (`allow update: if false`).
12. **Self-promoted admin:** signed-in non-admin tries `setDoc(doc(db, "admins", uid), { role: "admin" })` -> DENIED.
