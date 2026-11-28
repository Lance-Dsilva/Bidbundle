export const FRESH_SANDBOX_ACK = "I_ACKNOWLEDGE_PRIOR_RESOURCES_REQUIRE_RECONCILIATION";
export function requireSandboxEvidence(existing: Record<string, any> | null, acknowledgement?: string) {
  if (!existing) {
    if (acknowledgement !== FRESH_SANDBOX_ACK) throw new Error("Sandbox evidence missing: reconcile prior resources or explicitly authorize a separate fresh run. Policy recheck does not authorize recreation.");
    return { resumeVersion: 1 } as Record<string, any>;
  }
  if (existing.resumeVersion !== 1 || typeof existing.platformAccountId !== "string" || !existing.platformAccountId.startsWith("acct_")) throw new Error("Historical sandbox evidence needs reviewed identity reconciliation before resume.");
  if (existing.charged || existing.transferred || existing.refunded || existing.fullRefunded) throw new Error("Financial progress requires record-only reconciliation; automatic resume disabled.");
  return existing;
}
export function assertSandboxIdentity(expected: unknown, actual: unknown) {
  if (typeof expected !== "string" || !expected || expected !== actual) throw new Error("Sandbox resource identity mismatch; no mutations permitted.");
}
