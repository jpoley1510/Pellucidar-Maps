# Pellucidar WordPress Phase 2
Version 0.2.0 development source. This branch does not change the public GitHub Pages main branch.

## Security boundaries
- WordPress accounts/sessions, per-request nonce validation, HTTPS, custom GM and Player roles.
- Server maintains character ownership and filters player responses to the assigned Heroes and explicitly allowed sheet fields.
- One-use authorization: server consumes grant at proposal submission. GM has to review and edit/apply exactly one Advance before marking it applied; complete automated SWADE legality/audit is not provided yet.
- Shared database snapshot updates use revision compare-and-swap; stale writes fail. No authorizations are stored in browser local storage.
- Private API/portal replies are marked no-store. Validate actual GoDaddy edge caching and anonymous requests before inviting players.
- All real player data, credentials, guide payloads and artwork are excluded from this public development branch. The installer is separately built with the existing guide data and 13 portraits in guarded PHP resources. Never put private campaign backups here.
- The legacy GitHub Pages references are still public; moving or protecting their contents needs separate migration and cleanup.
- No data is removed on plugin deactivation.

## Build and test
Use PHP 8.3+ and WordPress 6.5+. Run PHP lint, tests/policy.php, and node --check for each JS file. Tests use synthetic data. Live role-specific acceptance tests remain necessary, including logged-out access, two players, grant consumption, GM review, caching, logout, session expiration and cross-device persistence.
