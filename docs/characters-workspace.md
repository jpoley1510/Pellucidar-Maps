# Characters workspace — initial browser-local release

Volume III literary NPCs N027–N039 are versioned campaign reference seeds. New characters, edits, and imports live in localStorage for this browser and are not transmitted to GitHub. Export backups before clearing storage. This is not authenticated or encrypted; never store confidential information. The source NPCs are provisional encounter builds, not legal starting PC builds.

## Implemented
- Separate NPC and Hero views, search, create, edit, duplicate, local delete, original restore and print.
- 36 source profiles and 283 profession templates; race and regional ancestry distinguished.
- Basic trait and skill budgets, skill selection and manual or automatically calculated Parry and Toughness.
- Optional source Edge and gear suggestions remain suggestions.
- JSON export/import for the web workspace. Import adapter for schema-version 3 GM Assistant character records; full compatibility has not been verified against the installed app.
- Advancement counts and notes, without online approval or full advancement workflow.

## Tests
All 13 source NPC IDs checked; all 283 source templates parsed and applied; attribute/skill budget, derived stats, and sample app-compatible import normalization tested. A synthetic DOM test checked initial library, search, creating a Hero, ancestry/profession selection, template application, saving, Hero filter and simulated reload persistence. Real-browser acceptance testing and original artwork transfer remain pending because the computer connection was interrupted. No test character was published.

## Pending
Upload 13 original character paintings (N027.jpg–N039.jpg) to character-art/, set artworkAvailable to true in assets/character-data.js, update source note. Add actual secure shared database and authentication, comprehensive app rules engine, PDF-style sheet and GM-authorized advancement, then test on Windows and Android.