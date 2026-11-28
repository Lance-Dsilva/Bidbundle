import { requireUser } from "@/lib/server/auth";
import { sandboxTrialEnabled } from "@/lib/server/stripe-sandbox-trial";
import { SandboxPaymentTrial } from "@/components/billing/SandboxPaymentTrial";

export const dynamic = "force-dynamic";
export default async function PaymentTestPage({ searchParams }: { searchParams: Promise<{ session_id?: string; cancelled?: string }> }) {
  const user = await requireUser("/app/payment-test");
  const params = await searchParams;
  return <SandboxPaymentTrial enabled={sandboxTrialEnabled()} verified={user.isVerified}
    sessionId={typeof params.session_id === "string" && params.session_id.length <= 255 ? params.session_id : null}
    cancelled={params.cancelled === "1"} />;
}
