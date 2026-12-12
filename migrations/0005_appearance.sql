CREATE TABLE IF NOT EXISTS axi_appearance (
 stage TEXT PRIMARY KEY CHECK(stage IN ('draft','published')),
 settings TEXT NOT NULL CHECK(length(settings)<=2000),
 revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TRIGGER IF NOT EXISTS axi_appearance_insert AFTER INSERT ON axi_appearance
BEGIN
 INSERT INTO axi_cms_activity(action,slug,lang,revision)
 VALUES(CASE WHEN NEW.stage='draft' THEN 'draft_created' ELSE 'published' END,'appearance','both',NEW.revision);
END;
CREATE TRIGGER IF NOT EXISTS axi_appearance_update AFTER UPDATE ON axi_appearance
BEGIN
 INSERT INTO axi_cms_activity(action,slug,lang,revision)
 VALUES(CASE WHEN NEW.stage='draft' THEN 'draft_updated' ELSE 'publication_updated' END,'appearance','both',NEW.revision);
END;
