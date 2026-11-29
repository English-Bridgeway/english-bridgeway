# Legal pages and compliance

Every legal page's default wording is in `src/data/policies.ts` and can be edited in
**Admin → Policies & business**. The wording is a careful starting point for an Indian
online-education business. It is **not legal advice**; have a lawyer or CA review it.

| Page | URL | Why |
| --- | --- | --- |
| Terms & Conditions | /terms | Contract with learners; Cashfree checks it |
| Privacy Policy | /privacy | DPDP Act 2023, IT Act 2000, SPDI Rules 2011 |
| Refunds & Cancellations | /refunds | Cashfree requirement; Consumer Protection Act 2019 |
| Payment Terms | /payment-terms | Cashfree requirement; prices, GST, failed payments |
| Shipping & Delivery | /shipping-delivery | Cashfree requirement (digital goods, nothing shipped) |
| Cookie Policy | /cookies | Explains storage; footer "Cookie settings" reopens the banner |
| AI Tutor & Voice | /ai-tutor-policy | AI and voice data disclosures |
| Security & Disclosure | /security | Responsible disclosure; also /.well-known/security.txt |
| Grievance Redressal | /grievance | E-Commerce Rules 2020 Grievance Officer, DPDP Act |

## Fill these in before going live (Admin → Policies & business)

- Legal business name (as on the bank account Cashfree pays out to)
- Registered address with PIN code
- Support email and phone
- GSTIN (if registered)
- City for legal disputes
- Grievance Officer name and email
- Security contact email (used in security.txt)

Until filled, the site uses the Site settings values (or "Grievance Officer").

## Things the wording promises, so keep them true

- No auto-renewal; prices include GST where it applies.
- Complaints acknowledged within 48 hours, resolved within 30 days; data requests answered within 30 days.
- Refund windows: 7 days, 25% of lessons; e-books refundable only if never opened.
- AI conversations are not stored on our servers; calls are not recorded.
- Data deleted within 90 days of an account-closure request; invoices kept 8 years.
- If analytics are ever added, they must check `hasConsent("analytics")` from `src/components/CookieConsent` before loading.
- Sign-up stores `learners.terms_accepted_at` when the "I agree" box is ticked (the Flutter app does not send it yet).
