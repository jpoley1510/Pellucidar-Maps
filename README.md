# Pellucidar-Maps

Campaign atlas and GM encyclopedia for Pellucidar: Beyond the Wasteland.

## Project roadmap

### 1. Campaign encyclopedia and maps
- [x] Campaign homepage and Village Atlas
- [x] Volume I: illustrated searchable Bestiary (52 entries)
- [x] Restore all 52 original campaign paintings from the final illustrated source guide
- [x] Volume II: illustrated searchable Peoples and Backgrounds (36 race/ancestry profiles, 283 profession templates, 26 experienced NPC references; all previously missing profile illustrations generated)
- [ ] Volume III: Characters
- [ ] Regional atlas with settlement pages and tactical battle map library (horizontal hexes, 2 yards/hex, max 60 × 60; larger settlements split into connected maps)

### 2. Secure access and shared data
- [ ] Select authenticated hosting and a secure shared data arrangement; evaluate the existing Box storage workflow.
- [ ] Implement genuine authentication and access control for GM and player accounts. GM sees all campaign data; players see only assigned characters and authorized resources.
- [ ] Move any material intended to be private out of public hosting and review the public repository/history before relying on privacy. The current GitHub Pages site and repository are public; hiding links or adding client-side password prompts is not access control.
- [ ] Support synchronized Windows and Android access, backups, and recovery.

### 3. Unified GM Assistant web application
- [ ] Plan an installable, responsive Progressive Web App (PWA) with useful offline access where practical.
- [ ] Port the existing Savage Worlds GM Assistant functionality: character and creature creation, ancestry/background/profession, Edges and Hindrances, ranks, prerequisites, advancement history, audit, creature variants, Roll20 export, campaign settings, and import/export.
- [ ] Preserve the existing GM Assistant until the web version is tested and approved.
- [ ] Integrate the encyclopedia, atlas, map library, NPC directory and adventure journal into the GM dashboard.

### 4. Player portal and authorized advancement
- [ ] Upon login, show the player's assigned characters on their landing page.
- [ ] Provide a responsive character sheet based on the previously approved PDF character sheet.
- [ ] Place an **Advance** button on the character sheet: disabled when no Advance is authorized; green and enabled when the GM grants one. Also communicate availability in text, not color alone.
- [ ] Build the player advancement dashboard showing eligible options, available Advances, rank and prerequisite checks.
- [ ] Allow GM to grant/revoke Advances and choose automatic acceptance or require final approval.
- [ ] Validate eligibility and budgets on the server, record changes in advancement history, and prevent double-spending an Advance or editing another player's character.
- [ ] Provide GM review/reversal and update the sheet after approval.
- [ ] Test the complete sign-in, permission, authorization, advancement, audit and synchronization flows on Windows and Android.

Keep credentials, personal information, and unrelated private files out of the public repository.
