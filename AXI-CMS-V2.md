# AXI Admin CMS V2 — staged release

## Scope
Responsive private dashboard, bilingual project list/editor, search/filter, SEO fields, draft saves with optimistic revisions, text preview, activity history, JSON content export. Publication to D1/API copies both translations in one guarded statement and requires fresh WebAuthn verification tied to the exact operation and session. No published deletion or unpublish, restore, media uploads, general page editor, or real analytics yet. The public portfolio still uses static content; publication is NOT a complete website update.

## Release procedure
1. Keep AXI_CMS_WRITE_ENABLED and AXI_CMS_PUBLISH_ENABLED unset (or 0) during code merge/production deployment. Existing AXI_ADMIN_ENABLED remains 1 for the owner. Confirm the enrollment secret was removed and the production redeployed.
2. Run migrations/0003_cms.sql in the correct D1 database, using the existing schema, after making a backup. This creates two tables, one index and four audit triggers; no existing data is changed. Do not copy production keys to preview.
3. Verify CI, preview build, anonymous and wrong-device rejection, logout/expiry, current owner login, absence of enrollment secret, and read-only CMS in production. Preview cannot authenticate by design.
4. Only after these checks, set AXI_CMS_WRITE_ENABLED=1 and redeploy. Create a test draft, inspect its preview and activity, export JSON, confirm public projects are unchanged. Keep AXI_CMS_PUBLISH_ENABLED=0.
5. Connect public rendering, project links, SEO and sitemap to authoritative D1 data and test in a separate branch before enabling publication. Existing media/guides must remain intact. Test real D1 and fresh Windows Hello publication with isolated content first. No new public write endpoints.
6. Emergency: set AXI_CMS_WRITE_ENABLED=0 and AXI_CMS_PUBLISH_ENABLED=0, redeploy; disable AXI_ADMIN_ENABLED if needed. No independent penetration test has been completed.

Security notes: only /api/admin handles CMS requests. Same-origin POST, session check and no-store headers inherited from V1. Draft writes and publication recheck a valid session in SQL. Publication challenge is single-use, session-bound, operation-bound and expires in 120 seconds. Input is validated server-side; UI uses textContent, not HTML injection. D1 audit triggers also log direct inserts/updates, not actor identity; not a tamper-proof audit log. Backups are local downloaded JSON, not encrypted nor full recovery. No claims of physical device attestation, protection against malware or stolen sessions, or security of all public scripts.
