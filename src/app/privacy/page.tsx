import type { Metadata } from "next";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 md:py-14">
      <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">Privacy Policy</h1>
      <p className="mt-2 text-sm text-navy/55">Last Updated: 5 December 2026</p>

      <article className="prose-legal mt-6 rounded-3xl bg-white p-5 shadow-card ring-1 ring-navy/5 md:p-8">
        <h2>1. Introduction</h2>
        <p>Welcome to Miracle Pay.</p>
        <p>
          Miracle Pay is a digital utility bill payment platform designed to provide users with a convenient way to pay electricity,
          water, telecommunications and other essential service bills through an online platform.
        </p>
        <p>
          We respect your privacy and are committed to protecting your personal information. This Privacy Policy explains how we
          collect, use, store, disclose and protect your information when you access or use our website and services.
        </p>
        <p>By accessing or using Miracle Pay, you acknowledge that you have read this Privacy Policy.</p>

        <h2>2. Information We Collect</h2>
        <p>To provide and improve our services, we may collect the following categories of information:</p>
        <h3>2.1 Personal Information</h3>
        <ul>
          <li>Full name</li>
          <li>Mobile phone number</li>
          <li>Email address</li>
          <li>Billing information</li>
          <li>Other information provided during account registration or customer support interactions.</li>
        </ul>
        <h3>2.2 Payment Information</h3>
        <ul>
          <li>Payment transaction references</li>
          <li>Transaction dates and amounts</li>
          <li>Payment status and confirmation details</li>
          <li>Relevant information provided by payment service providers.</li>
        </ul>
        <p>
          Payment card or banking information may be processed directly by third-party payment providers. The information retained
          by Miracle Pay will depend on the payment methods and integrations available on the platform.
        </p>
        <h3>2.3 Utility Account Information</h3>
        <p>When processing utility payments, we may collect:</p>
        <ul>
          <li>Utility provider information</li>
          <li>Customer or account numbers</li>
          <li>Bill reference numbers</li>
          <li>Payment amounts</li>
          <li>Relevant transaction details.</li>
        </ul>
        <h3>2.4 Technical Information</h3>
        <p>When you access our website, certain technical information may be collected automatically, including:</p>
        <ul>
          <li>IP address</li>
          <li>Browser type and version</li>
          <li>Device information</li>
          <li>Operating system</li>
          <li>Website usage information</li>
          <li>Cookies and similar technologies.</li>
        </ul>

        <h2>3. How We Use Your Information</h2>
        <p>We may use the collected information for the following purposes:</p>
        <ul>
          <li>To create and manage user accounts.</li>
          <li>To facilitate utility bill payments.</li>
          <li>To process and verify payment transactions.</li>
          <li>To generate payment confirmations and transaction records.</li>
          <li>To provide customer support and respond to inquiries.</li>
          <li>To communicate important service updates.</li>
          <li>To detect and prevent fraudulent, unauthorized or suspicious activities.</li>
          <li>To maintain website security and operational performance.</li>
          <li>To improve our platform and user experience.</li>
          <li>To comply with applicable legal, regulatory and financial obligations.</li>
        </ul>

        <h2>4. Payment Processing</h2>
        <p>
          Miracle Pay may work with third-party payment gateways, banks, financial institutions and other authorized payment service
          providers to facilitate transactions.
        </p>
        <p>
          When you make a payment through our platform, relevant transaction information may be shared with these providers to
          complete, verify and reconcile the payment.
        </p>
        <p>
          Payment transactions are subject to the terms, conditions and privacy practices of the relevant payment service providers.
          Miracle Pay does not guarantee the availability or uninterrupted operation of third-party payment services.
        </p>

        <h2>5. Sharing of Personal Information</h2>
        <p>We do not sell or rent your personal information to third parties. However, we may share relevant information with:</p>
        <ul>
          <li><strong>Utility Service Providers:</strong> To identify customer accounts, process payments and verify bill settlements.</li>
          <li><strong>Payment Service Providers:</strong> To facilitate and confirm payment transactions.</li>
          <li><strong>Technology and Hosting Providers:</strong> To operate, maintain and secure our website and systems.</li>
          <li><strong>Customer Support Providers:</strong> Where necessary to respond to customer inquiries.</li>
          <li><strong>Legal and Regulatory Authorities:</strong> Where disclosure is required or permitted by applicable law.</li>
        </ul>
        <p>
          Any sharing of information will be limited to what is reasonably necessary for the relevant purpose, subject to applicable
          legal requirements and appropriate safeguards.
        </p>

        <h2>6. Data Storage and Security</h2>
        <p>
          We take reasonable technical and organizational measures to protect personal information against unauthorized access,
          disclosure, alteration, loss, misuse or destruction.
        </p>
        <p>These measures may include:</p>
        <ul>
          <li>Secure website connections.</li>
          <li>Access restrictions and authentication controls.</li>
          <li>Data protection and security monitoring.</li>
          <li>Appropriate security measures for stored information.</li>
          <li>Internal procedures for handling personal information.</li>
        </ul>
        <p>
          Although we take reasonable steps to protect your information, no online platform or electronic transmission method can be
          guaranteed to be completely secure.
        </p>

        <h2>7. Data Retention</h2>
        <p>
          We retain personal information only for as long as reasonably necessary to fulfil the purposes described in this Privacy
          Policy, including providing services, maintaining transaction records, resolving disputes, preventing fraud and meeting
          applicable legal or regulatory requirements.
        </p>
        <p>
          When personal information is no longer required, we will take appropriate steps to securely delete, anonymize or otherwise
          dispose of it, subject to applicable recordkeeping obligations.
        </p>

        <h2>8. Cookies and Tracking Technologies</h2>
        <p>Our website may use cookies and similar technologies to improve functionality and user experience.</p>
        <p>These technologies may help us:</p>
        <ul>
          <li>Remember user preferences.</li>
          <li>Maintain website functionality.</li>
          <li>Understand website traffic and usage patterns.</li>
          <li>Identify technical issues.</li>
          <li>Improve website performance.</li>
        </ul>
        <p>
          You may manage or disable cookies through your browser settings. However, disabling certain cookies may affect some website
          features.
        </p>

        <h2>9. Third-Party Websites and Services</h2>
        <p>
          Our platform may contain links, integrations or references to third-party websites and services, including utility providers
          and payment service providers.
        </p>
        <p>These external services operate under their own privacy policies and terms of use.</p>
        <p>
          Miracle Pay is not responsible for the privacy practices, security or content of third-party websites and services. We
          encourage users to review the applicable privacy policies before providing personal information to third parties.
        </p>

        <h2>10. International Data Transfers</h2>
        <p>
          Where our technology infrastructure or third-party service providers process or store personal information outside Sri Lanka,
          such information may be transferred across national borders. Any such transfer will be subject to applicable legal
          requirements and appropriate data protection safeguards.
        </p>

        <h2>11. User Privacy and Data Protection</h2>
        <p>
          We are committed to handling personal information responsibly and in accordance with applicable data protection and privacy
          laws in Sri Lanka.
        </p>
        <p>Subject to applicable law and the provisions in force, users may have rights concerning their personal information, including:</p>
        <ul>
          <li>Requesting access to personal information.</li>
          <li>Requesting correction of inaccurate or incomplete information.</li>
          <li>Requesting deletion of personal information where legally applicable.</li>
          <li>Raising concerns about the processing of personal information.</li>
          <li>Withdrawing consent where processing is based on consent, subject to applicable limitations.</li>
        </ul>
        <p>To submit a privacy-related request, please contact us using the details provided below.</p>

        <h2>12. Children&apos;s Privacy</h2>
        <p>
          Miracle Pay is not intended for individuals who are below the age of 18. We do not knowingly seek to collect personal
          information from children through our platform. If we become aware that personal information has been collected from a
          child without an appropriate legal basis, we will take reasonable steps to address the situation.
        </p>

        <h2>13. Changes to This Privacy Policy</h2>
        <p>
          We may update or revise this Privacy Policy from time to time to reflect changes in our services, technology, business
          practices or applicable legal requirements. Any updates will be published on this page, together with the revised effective
          or updated date. Users are encouraged to review this page periodically to remain informed about how their information is
          handled.
        </p>

        <h2>14. Contact Us</h2>
        <p>
          If you have any questions, concerns or requests relating to this Privacy Policy or the handling of your personal information,
          please contact us:
        </p>
        <p>
          <strong>My Miracle Pay – Customer Support</strong>
          <br />
          Telephone: <a className="font-semibold text-lime-600" href={SITE.phoneHref}>{SITE.phone}</a>
          <br />
          Email: <a className="font-semibold text-lime-600" href={`mailto:${SITE.email}`}>{SITE.email}</a>
          <br />
          Address: {SITE.address}
          <br />
          Website: {SITE.domain}
        </p>
        <p>We appreciate your trust in Miracle Pay and remain committed to providing a secure and convenient digital payment experience.</p>
        <p>
          <strong>Miracle Pay</strong>
          <br />
          Your Everyday Payments, Simplified.
        </p>
      </article>
    </div>
  );
}
