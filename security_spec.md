# KISAN SETU — Firestore Security Specification

## Bootstrapped Admin
- Primary Admin Email: `o5934492@gmail.com` (requires `email_verified == true` and verified Firebase Auth token).

## Collections & Access Boundaries
1. `/users_public/{userId}`
   - `get`: Publicly readable (contains only `uid`, `displayName`, `role`, `district`, `state`, `photoUrl`, `verifiedIdentity`, `updatedAt` — zero email/phone PII).
   - `list`: Disallowed for unauthenticated scraping; permitted only for `isAdmin()` or filtered owner queries (`resource.data.uid == request.auth.uid`).
   - `create` / `update`: Strictly `isOwner(userId) && isVerifiedUser()` with `isValidPublicUserProfile()`, preventing shadow keys and role escalation (`role` cannot be set to `'admin'` by client).
2. `/users/{userId}/private/profile`
   - `get`, `list`: Strictly `isOwner(userId)` or `isAdmin()`. Never readable by other users.
   - `create` / `update`: Strictly `isOwner(userId) && isVerifiedUser()` with `isValidPrivateUserProfile()`, enforcing `uid == request.auth.uid`, `emailVerified == true`, all 44 Indian & worldwide language codes, and disallowing self-assignment of `role == 'admin'`.
3. `/users/{userId}/pump_devices/{pumpId}`
   - `get`, `list`, `create`, `update`, `delete`: Strictly `isOwner(userId) && isVerifiedUser()` (or `isAdmin()` for read), validating `id == pumpId`, `userId == request.auth.uid`, HTTP/HTTPS endpoint prefix, safe HP/pin/timer numeric bounds, and `affectedKeys()` guards on updates. Never stores Wi-Fi passwords in Firestore.
4. `/marketplace/{listingId}`
   - `get`, `list`: Readable by signed-in verified users and public visitors when `resource.data.status == 'active'` (or owner/admin). List queries must scope to `status == 'active'` unless owner/admin.
   - `create`: `isVerifiedUser()`, `sellerId == request.auth.uid`, `aiSurveyPassed == true`, positive quantity and price bounds, valid keys only.
   - `update`: Seller can update non-immutable crop fields (`quantityQuintals`, `pricePerQuintal`, `description`, `status`) keeping `sellerId` unchanged; Admin can moderate `status`.
   - `delete`: Seller (`resource.data.sellerId == request.auth.uid`) or Admin.
5. `/marketplace/{listingId}/orders/{orderId}`
   - Parent gate: `get(/databases/$(database)/documents/marketplace/$(listingId))` confirms listing exists and `status == 'active'`.
   - `get`, `list`: Strictly buyer (`resource.data.buyerId == request.auth.uid`), listing seller (`resource.data.sellerId == request.auth.uid`), or Admin.
   - `create`: `isVerifiedUser()`, `buyerId == request.auth.uid`, `sellerId == parentListing.data.sellerId`, `buyerId != sellerId`.
   - `update`: Seller or Admin can update `status`; Buyer can cancel their own order (`affectedKeys().hasOnly(['status'])`).
6. `/success_stories/{storyId}`
   - `get`, `list`: Publicly readable when `resource.data.verified == true` (or readable by creator `createdByUserId == request.auth.uid` or Admin).
   - `create`: `isVerifiedUser()`, `createdByUserId == request.auth.uid`, valid schema keys & positive yield bounds; non-admins can only create with `verified == false` pending verification.
   - `update`: Creator can update narrative/metrics keeping `createdByUserId` immutable; Admin can update `verified` and `verifiedSource`.
   - `delete`: Creator or Admin.
7. `/users/{userId}/email_scans/{scanId}`
   - `get`, `list`, `create`, `delete`: Strictly `isOwner(userId) && isVerifiedUser()` (or `isAdmin()` for read), validating `id == scanId`, `userId == request.auth.uid`, valid `verdict` enum, `riskScore` bounded `[0, 100]`, and bounded string lengths.
8. `/test/connection`
   - `get`: Allowed for connection check probe; writes denied.
9. Default Deny
   - Catch-all `match /{document=**} { allow read, write: if false; }` denies everything else.
