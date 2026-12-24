/**
 * Security rules verification suite (Dirty Dozen payloads) for FinTrack AI.
 * Run against the Firebase Emulator Suite with @firebase/rules-unit-testing.
 */
export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated read of private profile', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Cross-user transaction read (bob reading alice)', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Unverified email write attempt', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Identity spoofing ownerId on transaction create', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Shadow field isAdmin injected on profile create', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Shadow field extraField injected on transaction update', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Tampering immutable ownerId/createdAt on savings jar', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Forged createdAt timestamp instead of request.time', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Invalid document ID containing special characters or >128 chars', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Value poisoning: 5000-char merchant or string amount', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Unbounded SplitGroup arrays (>20 members or >50 expenses)', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Updating cancelled transaction (terminal state locked)', expected: 'PERMISSION_DENIED' },
  { id: 13, name: 'Date index poisoning or out-of-range numeric amount/monthlyIncome', expected: 'PERMISSION_DENIED' },
];
