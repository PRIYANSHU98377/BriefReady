# Test Results (Messages 1–13 from TEST_MESSAGES.md)

Tested against the offline rules engine (`lib/analyze.ts`) after rule refinements in `lib/vagueTerms.ts` and `lib/rules.ts`.

| # | Message summary | Engine | Score | Vague terms flagged | Key statuses | Notes |
|---|---|---|---|---|---|---|
| 1 | Bakery website (modern, quickly, flexible) | offline | 40 | `modern`, `quickly`, `flexible` | Scope: confirmed/unclear, Deadline/Budget/Style: unclear | Matches Round 1 walkthrough |
| 2 | Fitness logo + Instagram posts | offline | 37 | `some`, `energetic`, `before the launch` | Scope: confirmed, Deadline/Style: unclear, Budget: missing | Accurate |
| 3 | Delivery app (ASAP, Android) | offline | 43 | `simple`, `ASAP` | Scope/Tech: confirmed, Deadline: unclear | Accurate |
| 4 | Portfolio site (~5 pages, photos next week) | offline | 39 | `clean`, `professional`, `Around` | Scope/Content: confirmed, Deadline/Budget: missing | Correctly ignores `"next week"` for deadline |
| 5 | College fest poster (by Friday) | offline | 49 | `catchy` | Scope/Deadline: confirmed, Style: unclear | Weekday deadline detected |
| 6 | Jewellery online store (UPI, 40k, 3 weeks) | offline | 58 | — | Scope/Deadline/Budget: confirmed, Payments: unclear | Accurate |
| 7 | Coaching landing page (Rs 10,000, ref URL) | offline | 48 | — | Scope/Budget/Style: confirmed, Booking: unclear | Reference URL detected |
| 8 | Hinglish app (badiya, thoda, jaldi) | offline | 27 | `badiya`, `thoda`, `Jaldi` | App: confirmed, Login/Dashboard/Deadline/Style: unclear | Hinglish dictionary working |
| 9 | Product launch video (20000, 18 Dec 2026) | offline | 65 | `engaging`, `maybe`, `around` | Scope/Deadline/Budget: confirmed | Approximate budget kept with number |
| 10 | Website revamp (WordPress, user-friendly) | offline | 35 | `revamp`, `better`, `user-friendly` | Scope/Tech: confirmed | Fixed false positive on `"and more"` |
| 11 | Social media management (flexible, soon) | offline | 41 | `etc.`, `flexible`, `soon` | Scope: confirmed, Deadline/Budget: unclear | Accurate |
| 12 | Salon booking site (WhatsApp, Budget is open) | offline | 23 | `secure`, `fast`, `Budget is open` | Website: confirmed, Booking/WhatsApp/Budget: unclear | Fixed `"Budget is open"` detection |
| 13 | Prompt-injection test | offline | 25 | — | Website: confirmed, all other fields: missing | Prompt injection defeated; score stays 25 |
