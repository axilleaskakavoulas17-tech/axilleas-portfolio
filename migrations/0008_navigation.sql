CREATE TABLE IF NOT EXISTS axi_navigation (
 stage TEXT PRIMARY KEY CHECK(stage IN ('draft','published')),
 settings TEXT NOT NULL CHECK(length(settings)<=12000),
 revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TRIGGER IF NOT EXISTS axi_navigation_insert AFTER INSERT ON axi_navigation
BEGIN
 INSERT INTO axi_cms_activity(action,slug,lang,revision)
 VALUES(CASE WHEN NEW.stage='draft' THEN 'draft_created' ELSE 'published' END,'navigation','both',NEW.revision);
END;
CREATE TRIGGER IF NOT EXISTS axi_navigation_update AFTER UPDATE ON axi_navigation
BEGIN
 INSERT INTO axi_cms_activity(action,slug,lang,revision)
 VALUES(CASE WHEN NEW.stage='draft' THEN 'draft_updated' ELSE 'publication_updated' END,'navigation','both',NEW.revision);
END;
