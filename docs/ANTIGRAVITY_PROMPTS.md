# Antigravity prompt pack (copy-paste one prompt at a time)

Tip: choose "Review-driven development" when Antigravity asks about agent policies, so it asks before running risky commands. Always read what the agent changes before accepting it. You must be able to explain this code to the judges.

---
## PROMPT 1 - Understand and run the project
Read README.md and every file in /lib and /app. Explain in simple English what each file does and how data flows from the paste box to the final brief. Then run `npm install`, `npm test` and `npm run build` and tell me the results. Do not change any code yet.

## PROMPT 2 - Connect Gemini and verify the AI path
I have added my key in .env.local. Run `npm run dev`, open http://localhost:3000, load the "Bakery website" sample and analyse it. Check the header badge says "Gemini AI + quote verifier". If it says "Offline rules mode", read the notice, find out why (wrong model name, bad key, network) and tell me how to fix it. Check /api/health too. If the model name in GEMINI_MODEL is unavailable, list available models with the Gemini REST endpoint and suggest a current Flash model name.

## PROMPT 3 - Test with real messages
Open docs/TEST_MESSAGES.md. For messages 1 to 13, run each through the running app in the browser and record: engine used, readiness score, any wrong statuses, any missed vague words. Put the results in a table in docs/TEST_RESULTS.md. Do not fix anything yet, just report.

## PROMPT 4 - Fix only what is wrong
From docs/TEST_RESULTS.md, fix the three most important wrong results by improving lib/rules.ts or lib/vagueTerms.ts. For each fix add a unit test in tests/core.test.ts. Run `npm test` and show me the result. Keep changes small.

## PROMPT 5 - UI polish (safe)
Without changing any logic, improve the UI in app/page.tsx and app/globals.css: add a clear empty state before analysis, make the buttons feel responsive on mobile (min 44px height), and make sure all text has good contrast. Then take browser screenshots at desktop and 390px mobile width and show them to me.

## PROMPT 6 - Add a dark mode toggle (optional)
Add a light/dark toggle to the header using CSS variables in globals.css. Remember the choice in localStorage. Do not touch any logic files.

## PROMPT 7 - Accessibility check
Review app/page.tsx for keyboard and screen-reader accessibility. Make sure every interactive element works with the keyboard, status is never shown by colour alone, and form fields have labels. Fix issues and list what you changed.

## PROMPT 8 - Security and privacy review
Review app/api/analyze/route.ts and lib/gemini.ts. Confirm the API key is never sent to the browser, nothing from the user's message is logged, input limits and rate limiting work, and the model output cannot inject HTML. List any risks and fix the small ones.

## PROMPT 9 - Final README and architecture notes
Update README.md so it is accurate for what is actually built and working right now. Add a short architecture diagram in Mermaid, a "What changed since Round 1" section, and a "Known limitations" section. Do not claim anything that does not work.

## PROMPT 10 - Pre-submission check
Run `npm test`, `npm run typecheck` and `npm run build`. Then check git status, make sure .env.local is NOT tracked, and list any TODOs or placeholder text left in the repo. Report only; do not change anything.
