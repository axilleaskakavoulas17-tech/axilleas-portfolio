# AXI V6 — Production Edition

First stage: read-only owner release diagnostics, explicit effective publish gates, presence checks for expected D1 tables, canonical Cloudflare SEO metadata and published-only dynamic sitemap. No new D1 migration at this stage. No secret values returned, no configuration changes through the dashboard.

## Release gate

- CI, Cloudflare preview, production deploy, fresh D1 Time Travel bookmark and content backup.
- Confirm Windows Hello login from enrolled browser, deny new device without existing credential, logout, expiry and cross-origin requests. No hardware attestation or external audit is claimed.
- Clean the old test drafts before publication. Keep the enrollment secret removed.
- Enable public rendering first, one module at a time; compare original layout, photos, links, forms, EN/EL, responsive and reduced-motion behavior.
- Enable matching publish flag only after rendering checks. Use Windows Hello to publish a reversible test and confirm public content and history. Disable publish flag on error.
- Media upload and analytics independently opt in; D1 quotas apply. Test private/public image access, and analytics opt-out and privacy notice.
- Search Console: submit https://axilleas.pages.dev/sitemap.xml after deployment. Search ranking not guaranteed.

The sitemap contains static routes plus valid published project pairs and active published custom pages when their rendering flags are enabled. It excludes admin, drafts and withdrawn pages. On DB errors it returns the static baseline. Static metadata is rewritten in dist only, not the original source or body links. SEO uses one canonical URL per bilingual page; language-specific URLs are not implemented. Existing project detail sections and layouts are bounded, not arbitrary HTML or JS editing.

Remaining: final security and quota review, real browser smoke tests, controlled activation, operational guide. No production flags changed by this PR.

Hardening: enforce the existing 400-row project catalog limit at writes, preserving updates and atomic bilingual publication. Generated project detail reads query the requested slug only, provide HEAD responses and explicit noindex 404 for absent projects when the catalog query succeeds. Upload flag now controls writes only; previously uploaded images remain accessible to the authenticated owner or active published builder references, even if uploads are turned off. Disabling builder rendering revokes public image access. The admin tab rechecks the local deadline on visibility/pageshow. No new migration; no claim of external penetration testing or measured production speed.
