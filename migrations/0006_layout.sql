CREATE TABLE IF NOT EXISTS axi_layout (
 page TEXT NOT NULL CHECK(page IN ('index','about','gallery')),
 stage TEXT NOT NULL CHECK(stage IN ('draft','published')),
 settings TEXT NOT NULL CHECK(length(settings)<=2000),
 revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(page,stage)
);
CREATE TRIGGER IF NOT EXISTS axi_layout_insert AFTER INSERT ON axi_layout
BEGIN
 INSERT INTO axi_cms_activity(action,slug,lang,revision)
 VALUES(CASE WHEN NEW.stage='draft' THEN 'draft_created' ELSE 'published' END,'layout:'||NEW.page,'both',NEW.revision);
END;
CREATE TRIGGER IF NOT EXISTS axi_layout_update AFTER UPDATE ON axi_layout
BEGIN
 INSERT INTO axi_cms_activity(action,slug,lang,revision)
 VALUES(CASE WHEN NEW.stage='draft' THEN 'draft_updated' ELSE 'publication_updated' END,'layout:'||NEW.page,'both',NEW.revision);
END;
