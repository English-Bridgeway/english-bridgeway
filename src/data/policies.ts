import { site } from "./site";
import type { SubscriptionPlan } from "../types";

// Business details and the legal pages (Terms, Refunds, Privacy, Payments, Delivery, Cookies,
// AI tutor, Security and Grievances). These are the defaults; Admin → Policies & business can
// edit every field, and the saved values are applied at start-up like the rest of the content
// (data/content.ts).
//
// Policy text is plain text: "## " starts a heading, "- " a bullet, a blank line a new
// paragraph. {business}, {site}, {website}, {email}, {phone}, {address}, {jurisdiction},
// {grievance_officer}, {grievance_email} and {security_email} are replaced with the business
// details below, so they only need filling in once.
//
// This wording is a careful starting point written for an Indian online-education business.
// It is not legal advice: have a lawyer or CA check it before relying on it.

export interface BusinessDetails {
  /** Registered business or proprietor name, as on the bank account Cashfree pays out to. Empty uses the site name. */
  legalName: string;
  /** Full registered address. Empty uses the site's location. */
  address: string;
  /** Support phone. Empty uses the WhatsApp number. */
  phone: string;
  /** Support email. Empty uses the site's contact email. */
  email: string;
  /** GSTIN, shown on the contact page when filled. */
  gstin: string;
  /** City whose courts handle disputes. Empty uses the first part of the site's location. */
  jurisdiction: string;
  /** Name of the Grievance Officer (Consumer Protection (E-Commerce) Rules, IT Rules, DPDP Act). Empty says "Grievance Officer". */
  grievanceOfficer: string;
  /** Grievance Officer's email. Empty uses the support email. */
  grievanceEmail: string;
  /** Where security researchers report problems (security.txt). Empty uses the support email. */
  securityEmail: string;
}

export interface PolicyDoc {
  title: string;
  /** Last updated, YYYY-MM-DD. */
  updated: string;
  body: string;
}

export type PolicyKey = "terms" | "refunds" | "privacy" | "payments" | "delivery" | "cookies" | "ai" | "security" | "grievance";

export type Policies = {
  business: BusinessDetails;
  /** Shown under the prices on the Pricing page. */
  pricingNote: string;
} & Record<PolicyKey, PolicyDoc>;

/** Address, menu label and search description of each policy page, in menu order. */
export const policyPages: { key: PolicyKey; path: string; label: string; about: string }[] = [
  { key: "terms", path: "/terms", label: "Terms & Conditions", about: "The terms for using {site} and buying its online English courses, subscription plans and e-books: accounts, prices in INR, delivery, acceptable use and governing law." },
  { key: "privacy", path: "/privacy", label: "Privacy Policy", about: "What personal data {site} collects, why, who it is shared with, how long it is kept and your rights under India's Digital Personal Data Protection Act, 2023." },
  { key: "refunds", path: "/refunds", label: "Refunds & Cancellations", about: "How cancellations and refunds work for {site} courses, subscription plans and e-books: eligibility, how to ask and how refunds are paid." },
  { key: "payments", path: "/payment-terms", label: "Payment Terms", about: "How payments to {site} work: prices in INR, GST, Cashfree Payments, failed and double payments, receipts and chargebacks." },
  { key: "delivery", path: "/shipping-delivery", label: "Shipping & Delivery", about: "{site} sells online courses, plans and e-books only. Nothing is shipped: access is delivered to your account within minutes of payment." },
  { key: "cookies", path: "/cookies", label: "Cookie Policy", about: "The cookies and browser storage {site} uses, why, and how to change your choice." },
  { key: "ai", path: "/ai-tutor-policy", label: "AI Tutor & Voice", about: "How the {site} AI speaking tutor and live voice practice work, what happens to your voice and messages, and the limits of AI answers." },
  { key: "security", path: "/security", label: "Security & Disclosure", about: "How {site} protects your account and payments, and how to report a security vulnerability responsibly." },
  { key: "grievance", path: "/grievance", label: "Grievance Redressal", about: "How to raise a complaint with {site}, the Grievance Officer's details and the time limits for a reply." },
];

const CONTACT = `## Contact us
{business}
{address}
Email: {email}
Phone: {phone}
Grievance Officer: {grievance_officer}, {grievance_email}`;

const TERMS = `These Terms and Conditions ("Terms") govern your use of {website} and our mobile app (together, the "Website") and the online English courses, subscription plans, e-books and learning services offered on them by {business} ("we", "us", "our"). By creating an account, buying anything, or using the Website, you agree to these Terms, our Privacy Policy ({website}/privacy) and the other policies linked below. If you do not agree, please do not use the Website.

## 1. Who we are
The Website is run by {business}, {address}. You can reach us at {email} or {phone}.

## 2. Our services
{site} offers online English learning: free grammar, vocabulary and spoken English lessons and quizzes, paid courses, subscription plans that open every course for a fixed period, e-books (PDF) sold one by one, live speaking practice with other learners, and an AI speaking tutor. Our current courses, plans, e-books and prices are listed on the Website, including the Pricing page ({website}/pricing).

## 3. Eligibility and your account
- You must be at least 18 years old, or use the Website with the consent and supervision of a parent or lawful guardian who agrees to these Terms on your behalf and makes any payment.
- Please give your correct name, email address and phone number when you register or pay.
- You are responsible for keeping your password safe and for everything done with your account. Tell us at once at {email} if you think someone else has used it.
- One account is for one learner. Sharing an account, or reselling or sub-licensing access, is not allowed.

## 4. Prices and payment
All prices are in Indian Rupees (INR, ₹) and payments are processed by our payment partner, Cashfree Payments. Courses, plans and e-books are one-time payments; nothing renews automatically. The full rules are in our Payment Terms ({website}/payment-terms), which are part of these Terms.

## 5. Delivery
Everything we sell is digital and delivered online; nothing is shipped. Access is unlocked on your account as soon as the payment is confirmed. See our Shipping and Delivery Policy ({website}/shipping-delivery).

## 6. Refunds and cancellations
Refunds and cancellations are covered by our Refunds and Cancellations Policy ({website}/refunds), which is part of these Terms.

## 7. Free lessons and trial
Many lessons are free for everyone, and new accounts may get a free trial with limits on lessons, AI tutor messages and call minutes. What the trial includes is shown on the Website and may change from time to time.

## 8. Live speaking practice and community rules
Live voice calls and rooms connect you with other learners. You agree to be respectful and not to:
- harass, threaten, abuse, bully or discriminate against anyone;
- share sexual, violent, hateful or otherwise unlawful content, or content that is harmful to children;
- record other learners without their clear permission;
- ask other learners for money, personal details or contact outside the Website, or advertise anything.
Report a problem to {grievance_email}. We may end a call, and suspend or close an account, that breaks these rules.

## 9. AI tutor
The AI tutor is a computer program, not a human teacher. Its answers can be wrong, and it is for language practice only, not professional, medical, legal or financial advice. See our AI Tutor and Voice Policy ({website}/ai-tutor-policy).

## 10. Acceptable use
You agree not to:
- copy, record, download (except where we offer a download for your own use), resell, upload or share our lessons, e-books, audio or other content outside the Website;
- remove watermarks, copyright notices or access controls from any content;
- try to break, overload, scrape or get unauthorised access to the Website, other accounts or our systems (see our Security page for how to report a problem you find);
- use the Website for anything unlawful, or in a way that breaks the Information Technology Act, 2000 or the rules under it.

## 11. Intellectual property
All lessons, quizzes, e-books, text, audio, images, logos and software on the Website belong to {business} or its licensors and are protected by copyright and trade mark law. Buying a course, plan or e-book gives you a personal, non-exclusive, non-transferable right to use it for your own learning. It does not transfer ownership.

## 12. Your content
Messages, profile details and anything else you submit stay yours. You give us permission to store and use them only to run the Website and provide our services to you, as described in our Privacy Policy.

## 13. Suspension and closing an account
You can stop using the Website and ask us to delete your account at any time by writing to {email}. We may suspend or close an account that breaks these Terms, is used for fraud, or when the law requires it. Where it is fair to do so, we will tell you why and give you a chance to respond.

## 14. Learning results
We work hard to make our lessons useful, but your progress depends on your own practice. We do not guarantee any particular result, score, job, visa or exam outcome.

## 15. Availability
We try to keep the Website available at all times, but it may sometimes be unavailable for maintenance, upgrades or reasons beyond our control. We may change, add or remove lessons and features; if a paid course is withdrawn, the Refunds and Cancellations Policy applies.

## 16. Limitation of liability
The Website is provided "as is" and "as available". As far as the law allows, {business} is not liable for indirect, incidental or consequential loss from using the Website, and our total liability for any claim is limited to the amount you paid us for the service the claim is about. Nothing in these Terms limits any right you have under the Consumer Protection Act, 2019 that cannot be limited by contract.

## 17. Indemnity
If you break these Terms or the law while using the Website, you agree to cover the reasonable losses and costs this causes us, including legal fees.

## 18. Events beyond our control
We are not responsible for delays or failures caused by events beyond our reasonable control, such as natural disasters, epidemics, war, government orders, power or internet failures, or outages at our payment, hosting or AI providers.

## 19. Changes to these Terms
We may update these Terms from time to time. The latest version is always on this page with its date. For important changes we will also tell signed-in learners on the Website or by email. Using the Website after a change means you accept the updated Terms. A change never affects an order you have already paid for.

## 20. Complaints and disputes
If you have a complaint, please contact our Grievance Officer as described in our Grievance Redressal page ({website}/grievance) first; most problems are solved quickly that way. These Terms are governed by the laws of India. Subject to your rights as a consumer, disputes are subject to the exclusive jurisdiction of the courts at {jurisdiction}, India.

## 21. General
If any part of these Terms is found invalid, the rest still applies. If we do not enforce a right at once, we have not given it up. You may not transfer your account or these Terms to anyone else.

${CONTACT}`;

const REFUNDS = `This policy explains how cancellations and refunds work for courses, subscription plans and e-books bought on {website} from {business}. It is part of our Terms and Conditions.

## Try before you pay
Most of our lessons are free, and new accounts get a free trial of paid courses. Please use them to make sure a course suits you before you buy.

## Cancellations
- Courses, e-books and subscription plans are one-time payments. Nothing renews automatically, so there is never a recurring charge to cancel.
- To cancel a purchase within the refund period below, write to us as described under "How to ask for a refund" and we will cancel it and refund you.
- You can stop using a course or plan at any time, but stopping after the refund period does not make you eligible for a refund.

## Courses and subscription plans
- Within 7 days of payment: a full refund if you have completed no more than 25% of the lessons of the course (for a subscription plan, 25% of the lessons of the courses you used).
- After 7 days, or once more than 25% has been completed, the purchase is not refundable, except for the payment problems and faults below.

## E-books
E-books are digital files that can be kept once opened. For that reason:
- An e-book you have not opened or downloaded can be refunded in full within 7 days of payment.
- Once an e-book has been opened or downloaded it cannot be refunded, unless the file is faulty (for example it will not open, or pages are missing) and we cannot send you a working copy within 7 days.

## Payment problems
If you were charged twice for one order, or money was debited but the course, plan or e-book was not unlocked, the extra or failed amount is refunded in full. Failed payments are usually reversed to you automatically by your bank or Cashfree Payments within 5 to 7 working days; write to us if it has not arrived by then.

## Problems on our side
If something you paid for is withdrawn, or cannot be used because of a fault on our side that we cannot fix within 7 days, we refund you in full (for a subscription plan, for the unused part).

## When a refund is not given
- After the refund periods above, except for payment problems and faults on our side.
- When an account has been suspended for breaking our Terms and Conditions.
- For a free trial, free lessons or a course that was given to you free of charge.

## How to ask for a refund
Email {email} or message us on {phone} from the email or phone number on your account, with your order ID, what you bought and the reason. We confirm we have received your request within 48 hours and reply with a decision within 2 working days.

## How refunds are paid
Approved refunds are paid back to the original payment method (card, UPI, net banking or wallet) through our payment partner, Cashfree Payments. We start the refund within 2 working days of approval, and the money usually reaches you within 5 to 7 working days after that, depending on your bank. Refunds are made in INR for the amount you paid, including any GST charged. Access to a refunded course, plan or e-book ends when the refund is made.

## Not happy with our answer?
You can contact our Grievance Officer as described on our Grievance Redressal page ({website}/grievance).

${CONTACT}`;

const PRIVACY = `This Privacy Policy explains how {business} ("we", "us") collects and uses your personal data when you use {website} and our mobile app (the "Website"). We follow the Digital Personal Data Protection Act, 2023 ("DPDP Act"), the Information Technology Act, 2000 and the Information Technology (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011. For the DPDP Act, {business} is the "Data Fiduciary" for your data.

## Information we collect
- Account details: your name, email address, phone number, password (stored only as a one-way hash, never as text) and a profile photo if you add one.
- Profile details you choose to add, such as city, date of birth, English level and learning goal.
- Orders: what you bought, the amount, the date and the payment status. Card, UPI and bank details are entered on Cashfree Payments' secure page and never reach us.
- Learning activity: courses you open, lessons completed, quiz scores, and how many AI tutor messages and call minutes you have used.
- Live speaking practice: who you called or joined a room with, when, and for how long. Calls themselves are not recorded.
- AI tutor: the text of what you say or type to the tutor, sent to our AI provider to get a reply (see our AI Tutor and Voice Policy).
- Messages you send us through the contact form, email or WhatsApp.
- Technical data such as your IP address, browser and device type, used to keep the Website secure and working.

## Why we use it (and our legal basis)
We use your data only for the purposes below, based on the consent you give when you create an account or pay, or for "legitimate uses" the DPDP Act allows (such as meeting a legal duty or responding to an emergency):
- to create your account, give you what you paid for and show your progress;
- to process payments and refunds and issue receipts and tax invoices;
- to run the AI tutor and live speaking practice;
- to answer your questions and send you important messages about your account or orders;
- to prevent fraud, abuse and security problems;
- to keep the records the law requires, for example tax and accounting records.
We do not sell your personal data, we do not use it for advertising, and we do not make decisions about you that have legal effects solely by automated means.

## Who we share it with
We share only what each needs, with:
- Cashfree Payments, to process payments and refunds;
- our hosting provider (Amazon Web Services), which runs the Website and stores its database;
- the AI provider that answers your messages to the AI tutor, and the text-to-speech provider that turns the tutor's replies into speech (ElevenLabs), when you use the tutor;
- Google, which serves the Website's fonts (your browser contacts Google's font servers), and, if you use voice input in Chrome, Google's speech recognition, which your browser runs;
- the government, courts or police, when the law requires it.
Some of these providers may process data outside India. We only transfer data to countries the Government of India has not restricted, and we require providers to protect it.

## Children
If you are under 18, a parent or lawful guardian must create the account or give consent for you. We do not track children's behaviour for advertising or target advertising at them. If you think a child has given us data without consent, write to {grievance_email} and we will delete it.

## How we protect your data
We use reasonable security practices, including HTTPS encryption for all traffic, hashed passwords, access controls so only authorised staff can see learner data, signed time-limited links for e-books, and regular software updates. If a personal data breach happens, we will inform the Data Protection Board of India and the people affected, as the DPDP Act requires. Read more on our Security page ({website}/security).

## How long we keep it
- Account and learning data: while your account is open, and deleted within 90 days after you ask us to close it (unless the law needs us to keep part of it).
- Orders, invoices and payment records: 8 years, as Indian tax and accounting laws require.
- Call logs and usage counts: up to 1 year.
- Contact messages: up to 2 years.
- Security logs: up to 180 days.

## Your rights
Under the DPDP Act you can:
- ask for a summary of the personal data we hold about you and who we have shared it with;
- ask us to correct, complete or update it;
- ask us to erase it, and close your account;
- withdraw your consent at any time (this does not affect what we did before, but we may no longer be able to provide some services);
- nominate another person to use these rights for you if you die or cannot act yourself;
- complain to our Grievance Officer, and if you are not satisfied, to the Data Protection Board of India.
To use any of these rights, email {grievance_email} from the email on your account. We reply within 30 days at most.

## Cookies and storage
We use only the cookies and browser storage the Website needs to work. Our Cookie Policy ({website}/cookies) explains them and how to change your choice.

## Grievance Officer
{grievance_officer}
{business}, {address}
Email: {grievance_email}
We acknowledge complaints within 48 hours and resolve them within 30 days. See our Grievance Redressal page ({website}/grievance).

## Changes to this policy
We may update this policy. The latest version is always on this page with its date, and for important changes we will tell signed-in learners on the Website or by email.

${CONTACT}`;

const PAYMENTS = `These Payment Terms explain how payments to {business} on {website} work. They are part of our Terms and Conditions.

## Prices
- All prices are shown and charged in Indian Rupees (INR, ₹).
- The price you see at checkout is the full amount you pay. It includes GST where GST applies; there are no hidden charges.
- We may change prices at any time. A change never affects an order you have already paid for.
- Special prices and offers are valid only for the time and conditions shown with them.

## How payments are processed
- Payments are processed securely by our payment partner, Cashfree Payments, a payment gateway regulated by the Reserve Bank of India. You can pay by UPI, debit or credit card, net banking or wallets.
- You enter your card, UPI or bank details on Cashfree's secure page. We never see or store them.
- Cashfree, your bank or card network may ask for extra checks, such as an OTP, to protect you.

## One-time payments, no auto-renewal
Courses, e-books and subscription plans are one-time payments. Subscription plans give access for a fixed period (for example 1, 3, 6 or 12 months) and do not renew automatically. You are never charged again unless you choose to buy again.

## Confirmation and receipts
When your payment succeeds, the purchase is unlocked on your account and Cashfree Payments sends a payment receipt to the email you gave at checkout. Your purchases are listed in your account. If you need a GST invoice, write to {email} with your order ID and your GSTIN.

## Failed, pending and double payments
- If a payment fails, no purchase is made. Any amount debited is normally reversed to you automatically by your bank or Cashfree within 5 to 7 working days.
- A payment can show as pending for a short time. We unlock your purchase as soon as Cashfree confirms it.
- If you were charged twice for the same order, write to {email}. The extra payment is refunded in full.

## Refunds
Refunds are covered by our Refunds and Cancellations Policy ({website}/refunds).

## Chargebacks and fraud
If you think a payment was not made by you, please contact us first at {email}; we usually solve it faster than a chargeback. We may suspend access while a chargeback or fraud check is open, and we may cancel orders that look fraudulent.

## Payments by minors
If you are under 18, a parent or guardian must make the payment.

${CONTACT}`;

const DELIVERY = `{business} sells online learning services and digital e-books only. This page explains how they are delivered.

## No physical shipping
We do not sell or ship any physical goods. There are no shipping charges, and no delivery to a postal address.

## How you get what you bought
- Courses and subscription plans: unlocked on your {site} account as soon as the payment is confirmed, usually within a few minutes. Open them from My learning on the Website or in our app.
- E-books: available to read online or download as a PDF from E-books on your account as soon as the payment is confirmed.
- You need an internet connection and a recent web browser, or our app, to use what you bought.

## Where we deliver
Our services are online and can be used from anywhere. Prices are in Indian Rupees and payments are processed in India.

## If access does not appear
If you have paid and the purchase is not on your account within 24 hours, write to {email} or message us on {phone} with your order ID. We will unlock it or, if we cannot, refund you as described in our Refunds and Cancellations Policy ({website}/refunds).

## How long access lasts
- Courses: for as long as the course is offered on the Website.
- Subscription plans: for the period shown when you bought the plan.
- E-books: for as long as your account is open. Downloaded PDFs are for your personal use only.

${CONTACT}`;

const COOKIES = `This Cookie Policy explains how {website} uses cookies and similar browser storage (such as local storage).

## What we use
Essential (always on). These are needed for the Website to work and cannot be switched off:
- keeping you signed in (a sign-in token kept in your browser's storage);
- remembering your learning progress, settings and the course you are on;
- remembering your cookie choice;
- security checks during payment, set by Cashfree Payments on its payment page.

Analytics (only if you allow it). If we add analytics to understand which lessons are used and improve them, it will only run after you choose "Accept all". We do not use analytics today.

We do not use advertising or tracking cookies, and we do not sell any data from cookies.

## Third-party services
- Fonts: the Website loads its fonts from Google Fonts, so your browser contacts Google's servers and shares your IP address with Google.
- Payments: Cashfree Payments' checkout page may set its own cookies for security and fraud prevention.

## Your choice
When you first visit, we ask for your choice. You can change it at any time with the "Cookie settings" link at the bottom of every page. You can also clear cookies and site data in your browser settings; you will then be signed out.

${CONTACT}`;

const AI = `{site} offers two kinds of speaking practice: an AI speaking tutor, and live voice calls and rooms with other learners. This page explains how they work and what happens to your voice and words.

## The AI tutor is a computer program
- The tutor is powered by a large language model from a third-party AI provider, with instructions written by us. It is not a human teacher, even when it has a name and a friendly personality.
- Its answers can be wrong, out of date or unsuitable. Use it for language practice only, not for professional, medical, legal, financial or exam-board advice.
- Do not tell the tutor passwords, payment details, ID numbers or anything private you do not want to share.

## What happens to your words and voice
- When you speak to the tutor, your browser or phone turns your voice into text. In Chrome and on many phones, the speech recognition built into the browser or phone (for example by Google or Apple) does this, under its own privacy terms. We do not receive or keep your voice recording.
- The text of your message, and the recent conversation, is sent to our AI provider to get a reply. We do not keep a copy of your conversation on our servers; we only count how many messages you send, to apply the limits of your plan.
- The tutor's replies are turned into speech by our text-to-speech provider (ElevenLabs). Only the tutor's text is sent, never your voice.
- Our providers may process data outside India. Where a provider lets us, we switch off the use of your messages for training its models.

## Live voice calls and rooms
- Calls and rooms connect learners directly, browser to browser, with encrypted audio (WebRTC). When a direct connection is not possible, the encrypted audio passes through our relay server.
- We do not record calls or rooms. We keep a log of who took part, when and for how long, to apply call-minute limits and to look into complaints.
- Other learners can hear you, so please do not share personal details you do not want them to know, and follow the community rules in our Terms and Conditions.
- To report a learner, write to {grievance_email} with the date and time of the call.

## Children
Learners under 18 should use the AI tutor and live calls only with a parent's or guardian's consent and supervision.

## Microphone permission
The Website asks for your microphone only when you start the AI tutor or a call. You can turn the permission off at any time in your browser or phone settings.

${CONTACT}`;

const SECURITY = `We take the security of your account, your data and your payments seriously. This page explains how we protect them and how to tell us about a security problem.

## How we protect you
- All traffic to {website} is encrypted with HTTPS (TLS).
- Passwords are stored only as strong one-way hashes, never as plain text, and sign-in is rate-limited against guessing.
- Card, UPI and bank details are entered on Cashfree Payments' PCI DSS compliant page and never reach our servers.
- Payment confirmations are checked against Cashfree's signed webhooks, so a payment cannot be faked from the browser.
- E-book files have no public address; each read or download uses a signed link that expires.
- Only authorised staff can see learner data, with separate admin accounts and an audit log of admin changes.
- Our servers are kept up to date and only the ports the Website needs are open.

## Keep your account safe
- Use a password you do not use anywhere else.
- We will never ask for your password, OTP, card number or UPI PIN by phone, email or WhatsApp. Anyone who does is not us.
- If you think someone has used your account, change your password and write to {email}.

## Reporting a vulnerability
If you have found a security problem in {website}, our app or our servers, please tell us at {security_email}. Our security contact details are also published at {website}/.well-known/security.txt.
Please include:
- what you found and where (the address or screen);
- the steps to reproduce it;
- what an attacker could do with it.
We will confirm we received your report within 3 working days, keep you updated, and let you know when it is fixed.

## Rules for testing
We will not take legal action against research done in good faith that follows these rules:
- Only test with accounts you own, and never access, change or delete other people's data. If you see someone else's data by accident, stop and tell us.
- Do not run denial-of-service tests, spam, social engineering or physical attacks, and do not use automated scanners that send large amounts of traffic.
- Do not make real payments with someone else's card or UPI, or try to get courses or money you have not paid for.
- Give us reasonable time to fix the problem before telling anyone else about it.
We do not run a paid bug bounty at the moment, but we are happy to thank you publicly if you would like.

${CONTACT}`;

const GRIEVANCE = `We want every learner to be happy with {site}. If something has gone wrong, here is how to tell us and what to expect. This page follows the Consumer Protection (E-Commerce) Rules, 2020, the Information Technology Act, 2000 and its rules, and the Digital Personal Data Protection Act, 2023.

## 1. Contact support first
Most questions about courses, payments, refunds and access are solved fastest by our support team:
- Email: {email}
- Phone or WhatsApp: {phone}

## 2. Grievance Officer
If your problem is not solved, or your complaint is about your personal data, content on the Website, or another learner's behaviour, contact our Grievance Officer:
{grievance_officer}
{business}
{address}
Email: {grievance_email}
Phone: {phone}

## What to include
- your name and the email or phone number on your account;
- your order ID, if the complaint is about a payment;
- what happened, when, and what you would like us to do.

## Time limits
- We acknowledge every complaint within 48 hours.
- We resolve complaints within 30 days of receiving them, and usually much sooner.
- Requests to remove unlawful content are acted on as quickly as the law requires.

## If you are still not satisfied
You can contact the National Consumer Helpline (dial 1915, or visit consumerhelpline.gov.in) or the consumer commission for your area. For complaints about your personal data, you can complain to the Data Protection Board of India after using our grievance process.

${CONTACT}`;

const UPDATED = "2026-11-29";

export const policies: Policies = {
  business: { legalName: "", address: "", phone: "", email: "", gstin: "", jurisdiction: "", grievanceOfficer: "", grievanceEmail: "", securityEmail: "" },
  pricingNote: "All prices are in Indian Rupees (INR, ₹) and include GST where it applies. Courses, plans and e-books are one-time payments; nothing renews automatically.",
  terms: { title: "Terms and Conditions", updated: UPDATED, body: TERMS },
  refunds: { title: "Refunds and Cancellations Policy", updated: UPDATED, body: REFUNDS },
  privacy: { title: "Privacy Policy", updated: UPDATED, body: PRIVACY },
  payments: { title: "Payment Terms", updated: UPDATED, body: PAYMENTS },
  delivery: { title: "Shipping and Delivery Policy", updated: UPDATED, body: DELIVERY },
  cookies: { title: "Cookie Policy", updated: UPDATED, body: COOKIES },
  ai: { title: "AI Tutor and Voice Policy", updated: UPDATED, body: AI },
  security: { title: "Security and Responsible Disclosure", updated: UPDATED, body: SECURITY },
  grievance: { title: "Grievance Redressal", updated: UPDATED, body: GRIEVANCE },
};

/** Subscription plans for sale (Admin → Subscription plans), kept current with the live content like the arrays in data/. */
export const subscriptionPlans: SubscriptionPlan[] = [];

/** The business details with the site's own details filling any blanks. */
export function businessInfo() {
  const b = policies.business;
  const email = (b.email ?? "").trim() || site.email;
  return {
    name: b.legalName.trim() || site.name,
    address: b.address.trim() || site.location,
    phone: b.phone.trim() || site.whatsapp,
    email,
    gstin: b.gstin.trim(),
    jurisdiction: b.jurisdiction.trim() || site.location.split(",")[0].trim() || "India",
    grievanceOfficer: (b.grievanceOfficer ?? "").trim() || "Grievance Officer",
    grievanceEmail: (b.grievanceEmail ?? "").trim() || email,
    securityEmail: (b.securityEmail ?? "").trim() || email,
  };
}
