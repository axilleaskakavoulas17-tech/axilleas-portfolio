# AXI backend foundation
Production binding: DB -> axilleas-database.
GET /api/health: read-only SELECT 1; returns 503 when DB unavailable.
GET /api/projects?lang=en or el: reads only published content after migration. No write routes.
Apply migrations/0001_content.sql to the intended D1 database before using projects endpoint. Do not initialize a database by calling a public HTTP route.
The current portfolio remains unchanged and does not yet consume these endpoints. Owner authentication, draft/publish and server-rendered integration are subsequent work. Do not put credentials in the repository. No production mutation endpoint before authentication and authorization have been verified.
_routes.json limits Functions to API paths. Configure Fail closed before introducing protected routes.
