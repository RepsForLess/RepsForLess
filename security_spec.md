# Security Specification — RepsForLess Private Admin Analytics

## 1. Data Invariants
1. **Single-Owner Admin Gate**: Only a Google-authenticated user with `request.auth.token.email == 'repsforlessuk@gmail.com'` **and** `request.auth.token.email_verified == true` may read, list, update, or delete any document in `analyticsEvents`, `adminSettings`, or `adminTodos`.
2. **Write-Only Public Telemetry**: Unauthenticated storefront visitors may ONLY `create` documents in `analyticsEvents` with a strict allowlist of keys, enum values, bounded string lengths, valid IDs (`^[a-zA-Z0-9_\-]+$`), and `createdAt == request.time`. They can NEVER `get`, `list`, `update`, or `delete` any analytics document.
3. **No PII Exposure**: Storefront events store only anonymous `visitorId`/`sessionId` tokens, route/product IDs, coarse device type, and referrer hostname — never emails, phone numbers, or customer names.
4. **Immutable Audit Fields**: `createdAt` is locked to `request.time` on creation and immutable on updates for `adminTodos`.
5. **Bounded Arrays & Payloads**: `excludedVisitorIds` is capped at 50 string entries (`<= 64` chars each). All string fields enforce explicit `.size()` bounds.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with `PERMISSION_DENIED`)
1. Unauthenticated `list` on `/analyticsEvents` (reading site traffic).
2. Signed-in non-admin user (`other@gmail.com`, verified) `list` on `/analyticsEvents`.
3. Spoofed unverified admin (`repsforlessuk@gmail.com`, `email_verified: false`) `get` on `/adminSettings/config`.
4. Non-admin `create` on `/adminTodos/todo1`.
5. Unauthenticated `update` on `/analyticsEvents/evt1` (tampering with view counts).
6. Unauthenticated `delete` on `/analyticsEvents/evt1` (wiping traffic history).
7. Shadow field injection on `/analyticsEvents/evt2` adding `isAdmin: true`.
8. Invalid event `type: "admin_login"` on `/analyticsEvents/evt3`.
9. Client-spoofed `createdAt` timestamp (year `2099`) on `/analyticsEvents/evt4`.
10. ID poisoning on `/analyticsEvents/` using a 300-character document ID containing `$` and spaces.
11. Unbounded `value: 999999999` or negative `value: -50` on `/analyticsEvents/evt5`.
12. Admin updating `/adminTodos/todo1` while mutating the immutable `createdAt` field or injecting an unknown shadow key `extraFlag: true`.
