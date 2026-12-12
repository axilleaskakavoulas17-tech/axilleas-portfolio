-- Additive; does not change existing project content or authentication credentials.
CREATE TABLE IF NOT EXISTS axi_cms_activity (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 action TEXT NOT NULL CHECK(action IN ('draft_created','draft_updated','published','publication_updated')),
 slug TEXT NOT NULL,
 lang TEXT NOT NULL,
 revision INTEGER NOT NULL,
 occurred_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS axi_cms_stepup (
 id TEXT PRIMARY KEY,
 session_hash TEXT NOT NULL,
 operation TEXT NOT NULL,
 challenge TEXT NOT NULL,
 expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS axi_cms_stepup_expiry ON axi_cms_stepup(expires_at);
CREATE TRIGGER IF NOT EXISTS axi_cms_draft_insert AFTER INSERT ON draft_projects
BEGIN INSERT INTO axi_cms_activity(action,slug,lang,revision) VALUES('draft_created',NEW.slug,NEW.lang,NEW.revision); END;
CREATE TRIGGER IF NOT EXISTS axi_cms_draft_update AFTER UPDATE ON draft_projects
BEGIN INSERT INTO axi_cms_activity(action,slug,lang,revision) VALUES('draft_updated',NEW.slug,NEW.lang,NEW.revision); END;
CREATE TRIGGER IF NOT EXISTS axi_cms_pub_insert AFTER INSERT ON published_projects
BEGIN INSERT INTO axi_cms_activity(action,slug,lang,revision) VALUES('published',NEW.slug,NEW.lang,NEW.revision); END;
CREATE TRIGGER IF NOT EXISTS axi_cms_pub_update AFTER UPDATE ON published_projects
BEGIN INSERT INTO axi_cms_activity(action,slug,lang,revision) VALUES('publication_updated',NEW.slug,NEW.lang,NEW.revision); END;
