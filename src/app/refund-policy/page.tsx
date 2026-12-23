import type { Metadata } from "next";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Refund Policy" };

export default function RefundPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 md:py-14">
      <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">Refund Policy</h1>
      <p className="mt-2 text-sm text-navy/55">Last Updated: 18 December 2026</p>

      <article className="prose-legal mt-6 rounded-3xl bg-white p-5 shadow-card ring-1 ring-navy/5 md:p-8">
        <h2>1. Introduction</h2>
        <p>
          My Miracle Pay aims to provide a convenient and reliable digital payment experience. This policy explains how we handle
          refund requests for mobile reloads and utility bill payments made through our platform.
        </p>
        <p>
          My Miracle Pay is operated by Miracle Digital (Pvt) Ltd. References to “My Miracle Pay”, “we”, “us” or “our” in this policy
          refer to the platform and its operating company.
        </p>

        <h2>2. Refund Eligibility</h2>
        <p>
          Refund requests may be reviewed and may be eligible for a refund or reversal in the following situations, subject to
          verification and applicable law:
        </p>
        <ul>
          <li>Payment was deducted but the transaction was unsuccessful.</li>
          <li>Duplicate payments caused by a technical or processing error.</li>
          <li>Mobile reloads or bill payments that were not successfully delivered.</li>
          <li>Other verified errors directly related to the processing of a transaction through My Miracle Pay.</li>
        </ul>
        <p>
          Successful transactions that have been delivered to the correct mobile number or utility account are generally not eligible
          for refunds, subject to applicable consumer protection laws.
        </p>
        <p>
          If incorrect mobile, account or bill details were entered by the customer and the transaction was successfully processed to
          those details, a refund may not be possible. We may assist with an investigation or reversal request where the relevant
          service provider or payment provider permits it. This does not limit any rights that cannot legally be excluded under
          applicable law.
        </p>

        <h2>3. Requesting a Refund</h2>
        <p>To request a refund or transaction investigation, contact our customer support team with:</p>
        <ul>
          <li>Transaction reference or order ID.</li>
          <li>Date and amount of payment.</li>
          <li>Relevant mobile number or utility account details.</li>
          <li>A brief description of the issue.</li>
          <li>Payment confirmation, where available.</li>
        </ul>
        <p>
          Please provide accurate information so that we can identify and review the transaction. We may request additional
          information reasonably required to verify the request.
        </p>

        <h2>4. Refund Review and Processing</h2>
        <p>
          All refund requests are subject to transaction verification. We may need to check the transaction status with the relevant
          payment provider, bank, telecommunications operator or utility service provider.
        </p>
        <p>
          Where a refund or reversal is approved, it will be processed through the relevant payment provider or payment method, where
          possible. The time required for a refund or reversal may vary depending on the payment gateway, bank, financial institution
          or service provider involved.
        </p>
        <p>
          Submitting a request does not guarantee approval. We will assess each request based on the available transaction
          information, the outcome of any provider investigation, the applicable terms and applicable law.
        </p>

        <h2>5. Contact Us</h2>
        <p>For refund-related inquiries or to request a transaction review, please contact:</p>
        <p>
          <strong>My Miracle Pay – Customer Support</strong>
          <br />
          Telephone: <a className="font-semibold text-lime-600" href={SITE.phoneHref}>{SITE.phone}</a>
          <br />
          Email: <a className="font-semibold text-lime-600" href={`mailto:${SITE.email}`}>{SITE.email}</a>
          <br />
          Address: {SITE.address}
        </p>
      </article>
    </div>
  );
}
