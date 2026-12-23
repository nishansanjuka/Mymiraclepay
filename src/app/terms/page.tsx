import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Terms & Conditions" };

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 md:py-14">
      <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">Terms &amp; Conditions</h1>
      <p className="mt-2 text-sm text-navy/55">Last Updated: 18 December 2026</p>

      <article className="prose-legal mt-6 rounded-3xl bg-white p-5 shadow-card ring-1 ring-navy/5 md:p-8">
        <h2>1. Introduction</h2>
        <p>Welcome to My Miracle Pay.</p>
        <p>These Terms &amp; Conditions govern your access to and use of the My Miracle Pay website and its digital payment services.</p>
        <p>
          My Miracle Pay provides an online platform designed to facilitate mobile reloads and payments for electricity, water,
          telecommunications and other essential utility services.
        </p>
        <p>
          My Miracle Pay is operated by Miracle Digital (Pvt) Ltd. In these Terms &amp; Conditions, “My Miracle Pay”, “we”, “us” and
          “our” refer to the platform and its operating company, Miracle Digital (Pvt) Ltd.
        </p>
        <p>
          By accessing or using our website, you agree to be bound by these Terms &amp; Conditions. If you do not agree with these
          terms, please do not use our platform.
        </p>

        <h2>2. Eligibility</h2>
        <p>By using My Miracle Pay, you confirm that:</p>
        <ul>
          <li>You are at least 18 years old.</li>
          <li>You have the legal capacity to enter into these Terms &amp; Conditions.</li>
          <li>The information you provide is accurate and complete.</li>
          <li>You are authorised to make payments using the payment method selected.</li>
        </ul>
        <p>We reserve the right to restrict access to our services where eligibility requirements are not met.</p>

        <h2>3. Our Services</h2>
        <p>My Miracle Pay provides an online platform through which customers may access available digital payment services, including:</p>
        <ul>
          <li>Prepaid mobile reloads.</li>
          <li>Postpaid mobile bill payments.</li>
          <li>Electricity bill payments.</li>
          <li>Water bill payments.</li>
          <li>Telecommunications and internet payments.</li>
          <li>Other utility and essential service payments made available on the platform.</li>
        </ul>
        <p>
          The availability of individual services may depend on the relevant service provider, payment gateway, technical
          integrations and operational conditions.
        </p>
        <p>We reserve the right to add, modify, suspend or discontinue any service, subject to applicable legal requirements.</p>

        <h2>4. User Responsibilities</h2>
        <p>When using My Miracle Pay, you agree to:</p>
        <ul>
          <li>Provide accurate and complete information when making transactions.</li>
          <li>Enter the correct mobile numbers, utility account numbers and payment references.</li>
          <li>Verify all transaction details before confirming a payment.</li>
          <li>Use a valid and authorised payment method.</li>
          <li>Avoid fraudulent, misleading or unauthorised activities.</li>
          <li>Not attempt to interfere with the security, functionality or operation of our website.</li>
          <li>Not use the platform for unlawful purposes.</li>
        </ul>
        <p>You are responsible for ensuring that the information entered before submitting a transaction is correct.</p>

        <h2>5. Payments and Transactions</h2>
        <p>
          All transactions made through My Miracle Pay are subject to the payment methods and processing procedures available on the
          platform.
        </p>
        <p>
          By initiating a payment, you authorise the relevant payment service provider to process the transaction using the selected
          payment method.
        </p>
        <p>Customers should review the transaction details carefully before completing a payment.</p>
        <p>
          A payment confirmation or transaction reference confirms that a payment step has been recorded by the relevant system; it
          does not necessarily mean that the relevant utility provider has completed its internal settlement process. Where available,
          customers should check the transaction status shown on the platform and allow for any provider processing time.
        </p>
        <p>
          We are not responsible for delays caused by banks, payment gateways, telecommunications networks or utility service
          providers beyond our reasonable control.
        </p>

        <h2>6. Transaction Errors and Refunds</h2>
        <p>Customers are responsible for checking the accuracy of the information entered before submitting a payment.</p>
        <p>
          Where a transaction fails, is duplicated or is affected by a verified technical error, customers may contact our support
          team for investigation.
        </p>
        <p>
          Any refund or reversal request will be handled in accordance with our separate{" "}
          <Link className="font-semibold text-lime-600" href="/refund-policy">Refund Policy</Link>.
        </p>
        <p>
          Successful payments made to the correct account or service details may not be refundable once accepted or processed by the
          relevant service provider, subject to applicable law. Where a customer has entered incorrect details, we may assist with an
          investigation or reversal request if the relevant provider permits it; however, recovery of the funds or reversal of the
          transaction cannot be guaranteed.
        </p>

        <h2>7. Service Availability</h2>
        <p>
          We aim to maintain the availability and functionality of My Miracle Pay. However, uninterrupted access cannot be guaranteed.
        </p>
        <p>Services may occasionally become unavailable due to:</p>
        <ul>
          <li>Scheduled maintenance.</li>
          <li>Technical issues or system failures.</li>
          <li>Payment gateway interruptions.</li>
          <li>Utility provider system interruptions.</li>
          <li>Internet or telecommunications disruptions.</li>
          <li>Circumstances beyond our reasonable control.</li>
        </ul>
        <p>
          We reserve the right to temporarily suspend access to the platform where necessary for maintenance, security or operational
          purposes.
        </p>

        <h2>8. Third-Party Services</h2>
        <p>
          Our platform may rely on third-party payment gateways, banks, financial institutions, telecommunications operators and
          utility service providers.
        </p>
        <p>These third parties operate under their own terms, conditions and policies.</p>
        <p>
          My Miracle Pay does not control all aspects of third-party systems and cannot guarantee their uninterrupted availability or
          performance.
        </p>
        <p>Users may also be subject to the applicable terms of the relevant third-party service providers.</p>

        <h2>9. Fees and Charges</h2>
        <p>
          Any applicable service fees, transaction charges or other costs associated with a payment will be displayed or communicated
          where applicable before the transaction is completed.
        </p>
        <p>Customers are responsible for reviewing the applicable charges before confirming a payment.</p>
        <p>
          Additional charges imposed directly by banks, financial institutions or payment service providers may be subject to their
          respective terms and conditions.
        </p>

        <h2>10. Limitation of Liability</h2>
        <p>To the extent permitted by applicable law, My Miracle Pay will not be liable for losses arising from:</p>
        <ul>
          <li>Incorrect information entered by a customer.</li>
          <li>Delays or interruptions caused by third-party service providers.</li>
          <li>Payment gateway or banking system failures.</li>
          <li>Internet connectivity or telecommunications issues.</li>
          <li>Unauthorised access resulting from the customer&apos;s failure to protect their own devices or credentials.</li>
          <li>Events beyond our reasonable control.</li>
        </ul>
        <p>
          Nothing in these Terms &amp; Conditions excludes or limits any liability or consumer rights that cannot legally be excluded
          or limited under applicable law.
        </p>

        <h2>11. Intellectual Property</h2>
        <p>
          All content, branding, logos, website designs, text, graphics and other materials displayed on My Miracle Pay are protected
          by applicable intellectual property laws, unless otherwise stated.
        </p>
        <p>
          Users may not reproduce, distribute, modify or commercially exploit any part of the platform without prior written
          permission from the relevant rights holder.
        </p>

        <h2>12. Suspension or Restriction of Access</h2>
        <p>We reserve the right to suspend, restrict or terminate access to our platform where we reasonably believe that:</p>
        <ul>
          <li>These Terms &amp; Conditions have been violated.</li>
          <li>The platform is being used for fraudulent or unlawful activities.</li>
          <li>A transaction involves suspicious or unauthorised activity.</li>
          <li>Access needs to be restricted for security, maintenance or legal reasons.</li>
        </ul>
        <p>
          Where appropriate, we may take steps to investigate suspicious activities and comply with applicable legal obligations.
        </p>

        <h2>13. Privacy and Personal Information</h2>
        <p>
          Your use of My Miracle Pay is also subject to our{" "}
          <Link className="font-semibold text-lime-600" href="/privacy">Privacy Policy</Link>, which explains how personal
          information is collected, used, stored and protected.
        </p>
        <p>
          By using our platform, you acknowledge that your information may be handled in accordance with our Privacy Policy and
          applicable data protection laws.
        </p>

        <h2>14. Changes to These Terms &amp; Conditions</h2>
        <p>
          We may update or revise these Terms &amp; Conditions from time to time to reflect changes in our services, technology,
          business practices or applicable legal requirements.
        </p>
        <p>
          Updated terms will be published on this page with the revised date. Where material changes are made, we will take
          reasonable steps to notify users through our website or other appropriate communication channels. Updated terms will apply
          from the date they become effective, subject to applicable law.
        </p>

        <h2>15. Governing Law</h2>
        <p>
          These Terms &amp; Conditions shall be governed by and interpreted in accordance with the laws of Sri Lanka, subject to any
          mandatory legal rights and protections applicable to users.
        </p>
        <p>
          Any disputes arising from the use of My Miracle Pay shall be addressed in accordance with applicable laws and legal
          procedures in Sri Lanka.
        </p>

        <h2>16. Contact Us</h2>
        <p>For questions, concerns or assistance relating to these Terms &amp; Conditions, please contact:</p>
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
