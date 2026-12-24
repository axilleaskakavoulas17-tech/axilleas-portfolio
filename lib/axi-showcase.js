// Editorial gate: approving a private draft and publishing a portfolio case are
// distinct decisions. Keep existing D1 rows and permissions untouched.
const APPROVED = new Map([['maintenance-manager','software'],['pi-server','hardware']]);
export const publicProjectSlug = slug => APPROVED.has(slug);
export const publicProjectRows = rows => Array.isArray(rows) ? rows.filter(r=>APPROVED.get(r.slug)===r.category && r.status==='completed') : [];
