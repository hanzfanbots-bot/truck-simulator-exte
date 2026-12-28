# Security Specification — Truk Simulator Exte Gank (Firestore Rules)

## 1. Data Invariants
1. **Default Deny**: All paths outside `/players/{userId}` and `/leaderboard/{userId}` are denied for read and write.
2. **Owner-Only Private Save (`/players/{userId}`)**:
   - Only the authenticated user whose `request.auth.uid == userId` may `get`, `create`, `update`, or `delete` their own document.
   - `list` is explicitly forbidden on `/players` to prevent account enumeration.
   - Zero PII (`email`, `phone`, `address`) is stored in `/players/{userId}`.
   - `ownerId` is immutable and must strictly match `request.auth.uid`.
   - `createdAt` is immutable and must equal `request.time` on creation; `updatedAt` must equal `request.time` on create and update.
3. **Public Non-PII Leaderboard (`/leaderboard/{userId}`)**:
   - Only authenticated users can `create`, `update`, or `delete` their own leaderboard entry (`userId == request.auth.uid`).
   - `get` and `list` are only allowed when `resource.data.isPublic == true` (zero PII fields allowed).
   - Strict numeric bounds prevent negative distance/telolet/oleng counts or oversized spam strings.
4. **Strict Keys & Types**:
   - Every `create` enforces `hasAll` + `hasOnly` matching `firebase-blueprint.json`.
   - Every `update` is wrapped by `isValid[Entity](incoming())` and uses `affectedKeys().hasOnly(...)`.

## 2. "Dirty Dozen" Adversarial Payloads (Expected: `PERMISSION_DENIED`)
1. Unauthenticated read on `/players/alice`.
2. Authenticated user `bob` reading `/players/alice`.
3. Authenticated user `bob` writing `/players/alice` with `ownerId: "alice"`.
4. Shadow/ghost field injection (`isAdmin: true`) on `/players/alice` create or update.
5. Client-forged `createdAt` timestamp (not `request.time`) on `/players/alice` create.
6. Mutating immutable `ownerId` or `createdAt` on `/players/alice` update.
7. Listing `/players` collection to scrape all profiles.
8. Oversized `playerName` (> 32 chars) on `/players/alice` or `/leaderboard/alice`.
9. Negative `money` or `money > 100000000` on `/players/alice`.
10. Invalid `chassis` enum (`"rocket_ship"`) on `/leaderboard/alice`.
11. Listing `/leaderboard` entries where `isPublic == false`.
12. Poisoned document ID (`/players/${'a'.repeat(200)}`) or invalid characters (`/players/bad$id`).
