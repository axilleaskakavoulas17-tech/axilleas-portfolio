# AXI Owner Auth V1 — staged, not activated

Owner-only WebAuthn authentication, using SimpleWebAuthn 14.2.0. No password account or public sign-up. The login shell is public but no authenticated dashboard data is served without a valid session. A one-time secret in Cloudflare permits exactly one credential registration. Only non-backup-eligible, non-backed-up credentials with user verification are accepted. A platform authenticator is requested; the attachment field is not hardware attestation. This does not independently prove a particular physical Windows PC or protect a compromised/unlocked Windows account. No Google/GitHub identity login is implemented. No content mutation API is included.

## Release gate

- Keep production AXI_ADMIN_ENABLED unset until dependencies, build, and security review are complete. No secret in source, screenshots, logs or chat.
- Install dependencies with Node 22+, generate and review package-lock.json and npm audit, run npm test; verify Pages Functions build and preview. Use an isolated D1 database for preview; the current code rejects all non-production origins. Do not weaken the production origin check to test it.
- Run the additive migrations/0002_owner_auth.sql on the intended D1 database. It creates four auth tables and does not change existing projects.
- Verify Production binding DB, Fail closed, and existing public API. If the build requires nodejs_compat, enable and retest it before activation.
- In Cloudflare Production Variables and secrets, add a secret AXI_ENROLLMENT_SECRET generated locally as 32 random bytes, base64url without padding (43 characters). Add AXI_ADMIN_ENABLED=1 only for deliberate activation, then redeploy.
- Open https://axilleas.pages.dev/admin on the intended Windows account and computer in recent Edge or Chrome. Enter the enrollment secret only there. Choose local Windows Hello, never a synced passkey or phone. After successful enrollment, remove AXI_ENROLLMENT_SECRET and redeploy. Never send anyone the secret or your Windows PIN. Login then requires the enrolled credential. If Windows offers only synced credentials, stop rather than relax policy.
- Confirm anonymous dashboard request returns 401, cross-origin denied, preview denied, bad enrollment denied, second enrollment denied, valid local login, wrong-device login denied, replay denied, logout invalidates session, expiry after 10 minutes, no sensitive cache entries. Check the original site, guides and forms again. Inspect actual responses and Cloudflare build logs.
- Do not add content writes until this gate passes. For future writes use authorization per endpoint, CSRF/origin protection and fresh WebAuthn confirmation for destructive changes.
- Emergency: unset AXI_ADMIN_ENABLED and redeploy, then invalidate sessions in D1. Owner credential reset is an explicit manual recovery operation under Cloudflare account control, not a public endpoint. Protect Cloudflare/GitHub accounts with MFA. V1 is not an independently audited security product.

## Security scope

Sessions are random 256-bit bearer tokens, stored as SHA-256 hashes, cookie Secure/HttpOnly/SameSite Strict, fixed 10-minute expiry. A stolen live session can still be replayed until expiry or revocation; device-bound credential checks apply at login, not to every request. Origin is pinned to production. All private API requests are POST, avoiding existing GET-only service-worker caching. The rate limiter is application-level and cannot prevent distributed denial of service or exhaustion of free quotas. The initial dashboard is deliberately read-only. Same-origin public site compromise remains a risk; isolate the admin on a separate origin if stronger assurance is required.
