# FinTrack AI — Firestore Security Specification

## 1. Data Invariants
1. Every document lives strictly under `/users/{userId}/...` and belongs to exactly one Firebase Auth user (`ownerId == userId == request.auth.uid`).
2. PII (`email`, `photoUrl`, `name`) is isolated inside `/users/{userId}/private/profile` with owner-only read/write access (never blanket `isSignedIn()` reads).
3. All document IDs (`userId`, `transactionId`, `subscriptionId`, `jarId`, `splitId`) must match `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
4. All writes require verified identity (`request.auth != null && request.auth.token.email_verified == true`), strict field validation via standalone `isValid[Entity]` helpers, and server timestamp integrity (`createdAt == request.time` on create; `updatedAt == request.time` on create/update; `ownerId` and `createdAt` immutable on update).
5. All `list` queries explicitly enforce `resource.data.ownerId == request.auth.uid` on top of path ownership.
6. All arrays (`SplitGroup.members`, `SplitGroup.expenses`) enforce strict `.size()` bounds (`<= 20` members, `<= 50` expenses) and first-element type checks when non-empty.
7. Indexed date strings (`Transaction.date`, optional `Subscription.renewalDate`) must match strict ISO date patterns (`YYYY-MM-DD` with optional ISO-8601 time suffix on transactions), and numeric amounts are strictly bounded (`[-1B, 1B]` for transactions, `[0, 1B]` for income, subscriptions, and jars).
8. Default-deny catch-all (`match /{document=**} { allow read, write: if false; }`) blocks every undeclared path.

## 2. "Dirty Dozen+" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read** of `/users/alice/private/profile`.
2. **Cross-user read** of `/users/alice/transactions/tx1` by authenticated user `bob`.
3. **Unverified email write** where `request.auth.token.email_verified == false`.
4. **Identity spoofing on create**: `bob` writes `/users/bob/transactions/tx2` with `ownerId: "alice"`.
5. **Shadow/ghost field injection on create**: adding `isAdmin: true` or `role: "admin"` to `UserPrivateProfile`.
6. **Shadow/ghost field injection on update**: adding `extraField: "hack"` during transaction update.
7. **Immutable field tampering**: modifying `ownerId` or `createdAt` on an existing `SavingsJar`.
8. **Timestamp forgery**: creating a transaction with client timestamp `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
9. **ID poisoning**: creating `/users/alice/transactions/bad$id!...` or a 200-char ID.
10. **Value poisoning / size exhaustion**: setting `merchant` to a 5,000-character string or `amount` to a string `"999"` or `999999999999`.
11. **Unbounded array abuse**: creating a `SplitGroup` with 500 `members` or 100 `expenses`.
12. **Terminal state mutation**: updating a transaction whose existing `status` is `'cancelled'`.
13. **Date index poisoning**: creating a transaction with `date: "not-a-date"` or negative `monthlyIncome`.
