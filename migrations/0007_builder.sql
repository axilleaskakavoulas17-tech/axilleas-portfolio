CREATE TABLE IF NOT EXISTS axi_builder (
 slug TEXT NOT NULL,
 stage TEXT NOT NULL CHECK(stage IN ('draft','published')),
 settings TEXT NOT NULL CHECK(length(settings)<=24000),
 withdrawn INTEGER NOT NULL DEFAULT 0 CHECK(withdrawn IN (0,1)),
 revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(slug,stage)
);
CREATE TRIGGER IF NOT EXISTS axi_builder_insert AFTER INSERT ON axi_builder
BEGIN
 INSERT INTO axi_cms_activity(action,slug,lang,revision)
 VALUES(CASE WHEN NEW.stage='draft' THEN 'draft_created' ELSE 'published' END,'builder:'||NEW.slug,'both',NEW.revision);
END;
CREATE TRIGGER IF NOT EXISTS axi_builder_update AFTER UPDATE ON axi_builder
BEGIN
 INSERT INTO axi_cms_activity(action,slug,lang,revision)
 VALUES(CASE WHEN NEW.stage='draft' THEN 'draft_updated' ELSE 'publication_updated' END,'builder:'||NEW.slug,'both',NEW.revision);
END;
