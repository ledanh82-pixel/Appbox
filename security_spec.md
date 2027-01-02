# KBOX Cloud License Security Specification

## 1. Data Invariants
1. **Default Deny**: Every Firestore path is denied unless explicitly matched and permitted.
2. **Master Source of Truth**:
   - `/licenses/{deviceId}` holds the authoritative activation code and access state (`pending`, `approved`, `revoked`, `expired`) for each KBOX TV Box.
   - `/admins/{uid}` is a read-only trusted directory marking additional admin UIDs alongside the bootstrapped verified owner email (`ledanh82@gmail.com` with `email_verified == true`).
3. **Self-Registration Cannot Self-Approve**:
   - A newly booted TV Box may `create` `/licenses/{deviceId}` only with `status == 'pending'`, `note == ''`, `approvedAt == 0`, `revokedAt == 0`, `expiresAt == 0`, `createdAt == request.time`, `updatedAt == request.time`, and `deviceId == pathId`.
   - Non-admin clients cannot `list`, `update`, or `delete` any `/licenses/{deviceId}` document.
4. **Admin Control**:
   - Only verified admins (`isAdmin()`) can `list` all devices, `update` status/note/expiry (via action-based `affectedKeys().hasOnly(...)` branches), pre-create an approved code (`pre-<code>`), or `delete` a record.
   - `createdAt` and `deviceId` are immutable on all updates.
5. **No PII Storage**:
   - `/licenses` never stores emails, phone numbers, passwords, or addresses.
6. **Temporal & Size Bounds**:
   - Every string field has strict `.size()` bounds synchronized verbatim with `firebase-blueprint.json`.
   - All document IDs match `^[a-zA-Z0-9_\-]+$` with length <= 128.
   - `createdAt` and `updatedAt` are validated strictly against `request.time`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Self-Approval on Create**: TV Box submits `status: "approved"` on `create /licenses/box-1`. -> DENIED
2. **Shadow Field Injection on Create**: TV Box adds `"isAdmin": true` ghost field on `create /licenses/box-1`. -> DENIED
3. **Spoofed Created Timestamp**: TV Box sends client epoch string instead of `request.time`. -> DENIED
4. **Mismatched Device ID**: Document `deviceId: "other-box"` inside path `/licenses/box-1`. -> DENIED
5. **Oversized ID Poisoning**: Path ID length 200 chars or containing invalid chars (`$`, `.`, `:`). -> DENIED
6. **Oversized String Poisoning**: `deviceName` with 500 characters (> 80). -> DENIED
7. **Unauthorized List Scraping**: Unauthenticated user or non-admin signed-in user calls `list /licenses`. -> DENIED
8. **Unauthorized Update (Approve Self)**: Non-admin tries `update /licenses/box-1` with `{ status: "approved" }`. -> DENIED
9. **Unauthorized Delete**: Non-admin tries `delete /licenses/box-1`. -> DENIED
10. **Email Spoofing Attack**: Signed-in user has `email: "ledanh82@gmail.com"` with `email_verified: false`. -> DENIED
11. **Value Poisoning on Update**: Admin sends `update /licenses/box-1` with `{ status: "hacked" }` or `{ expiresAt: "never" }`. -> DENIED
12. **Privilege Escalation on Admins**: Any user attempts `create` or `update` on `/admins/{uid}`. -> DENIED
