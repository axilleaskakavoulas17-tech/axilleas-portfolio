-- Additive; no changes to published projects or owner credentials.
CREATE TABLE IF NOT EXISTS axi_page_content (
 page TEXT NOT NULL,
 field_key TEXT NOT NULL,
 stage TEXT NOT NULL CHECK(stage IN ('draft','published')),
 en TEXT NOT NULL CHECK(length(en) BETWEEN 1 AND 4000),
 el TEXT NOT NULL CHECK(length(el) BETWEEN 1 AND 4000),
 revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(page,field_key,stage)
);
CREATE TRIGGER IF NOT EXISTS axi_page_content_insert AFTER INSERT ON axi_page_content
BEGIN
 INSERT INTO axi_cms_activity(action,slug,lang,revision)
 VALUES(CASE WHEN NEW.stage='draft' THEN 'draft_created' ELSE 'published' END,'page:'||NEW.page||':'||NEW.field_key,'both',NEW.revision);
END;
CREATE TRIGGER IF NOT EXISTS axi_page_content_update AFTER UPDATE ON axi_page_content
BEGIN
 INSERT INTO axi_cms_activity(action,slug,lang,revision)
 VALUES(CASE WHEN NEW.stage='draft' THEN 'draft_updated' ELSE 'publication_updated' END,'page:'||NEW.page||':'||NEW.field_key,'both',NEW.revision);
END;
