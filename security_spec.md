# Security Specification — วันวิวาห์ (Thai Wedding Planner)

## 1. Data Invariants
1. **Strict Workspace Isolation**: Every document under `/weddings/{weddingId}` and its subcollections (`members`, `tasks`, `ceremonies`, `budgetItems`, `guests`, `tables`, `vendors`, `scheduleItems`, `dayOps`, `postItems`) is strictly readable only by verified users who have a member document in `/weddings/{weddingId}/members/{uid}`.
2. **RBAC Enforcement (Master Gate)**:
   - `owner`: Full read/write on wedding data, manage member roles, revoke members, create/revoke invite codes.
   - `editor`: Read/write on planning data and public invitation, cannot promote self or modify other members' roles.
   - `viewer`: Strictly read-only across all wedding subcollections; all writes rejected.
3. **Public Invitation Isolation**: `/publicInvitations/{weddingId}` contains ONLY public card data (coupleNames, date, venue, mapUrl, dressCode, galleryUrls, schedule). No guest list, budget, sinsod, or envelope amounts exist on this document. `allow list: if false;` prevents scraping weddings.
4. **Guest RSVP Privacy & Self-Edit Only**:
   - Unauthenticated guests can `create` an RSVP under `/publicInvitations/{weddingId}/rsvps/{rsvpId}` only when `published == true` and `rsvpEnabled == true`.
   - Unauthenticated guests can NEVER `get` or `list` any RSVP document (zero PII leakage).
   - Unauthenticated guests can `update` ONLY their own RSVP by proving knowledge of the high-entropy `editToken` (`incoming().editToken == existing().editToken && existing().editToken.size() >= 24`) and cannot alter `weddingId`, `createdAt`, or `importedToGuests`.
5. **No Shadow Fields & Bounded Sizes**: Every `create` checks `hasAll` + `hasOnly`; every `update` checks `isValid[Entity](incoming())` + `affectedKeys().hasOnly(...)`; every string and array has strict upper size bounds.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Non-member Reading Private Guests**: Signed-in user `mallory` reads `/weddings/w1/guests/g1` -> `PERMISSION_DENIED`.
2. **Viewer Mutating Budget**: User with `role: 'viewer'` updates `/weddings/w1/budgetItems/b1` -> `PERMISSION_DENIED`.
3. **Self-Assigned Owner Escalation**: User joining via an `editor` invite code attempts to create `/weddings/w1/members/{uid}` with `role: 'owner'` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on Task**: Editor adds ghost key `isAdminApproved: true` to `/weddings/w1/tasks/t1` -> `PERMISSION_DENIED`.
5. **ID Poisoning**: Creating `/weddings/w1/tasks/` with invalid ID `../../evil` or 200-char string -> `PERMISSION_DENIED`.
6. **Public Scraping of Invitations**: Unauthenticated user calls `list` on `/publicInvitations` -> `PERMISSION_DENIED`.
7. **Unauthenticated Read of RSVPs**: Unauthenticated user calls `get` or `list` on `/publicInvitations/w1/rsvps` -> `PERMISSION_DENIED`.
8. **Cross-Guest RSVP Tampering**: Guest A attempts to update Guest B's RSVP with wrong `editToken` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Creating a task with backdated `createdAt` not equal to `request.time` -> `PERMISSION_DENIED`.
10. **Immutable Owner Overwrite**: Editor attempts to change `ownerId` on `/weddings/w1` -> `PERMISSION_DENIED`.
11. **Unverified Email Bypass**: Authenticated user with `email_verified: false` writes to `/weddings/w1/tasks/t1` -> `PERMISSION_DENIED`.
12. **Denial of Wallet Payload Bloat**: Submitting an RSVP with a 50KB `message` string or 500 `companions` -> `PERMISSION_DENIED`.
