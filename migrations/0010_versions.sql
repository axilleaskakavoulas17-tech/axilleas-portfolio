-- Additive snapshots: baseline of existing content, then up to 20 revisions per item/stage.
CREATE TABLE IF NOT EXISTS axi_versions (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 kind TEXT NOT NULL CHECK(kind IN ('project','page','appearance','layout','builder','navigation')),
 item TEXT NOT NULL,
 subkey TEXT NOT NULL,
 stage TEXT NOT NULL CHECK(stage IN ('draft','published')),
 revision INTEGER NOT NULL,
 payload TEXT NOT NULL CHECK(length(payload)<=100000),
 withdrawn INTEGER NOT NULL DEFAULT 0 CHECK(withdrawn IN (0,1)),
 captured_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(kind,item,subkey,stage,revision)
);
INSERT OR IGNORE INTO axi_versions(kind,item,subkey,stage,revision,payload,withdrawn) SELECT 'project',slug,lang,'draft',revision,json_object('slug',slug,'lang',lang,'category',category,'status',status,'title',title,'description',description,'seo_title',seo_title,'seo_description',seo_description,'sort_order',sort_order),0 FROM draft_projects;
CREATE TRIGGER IF NOT EXISTS axi_versions_draft_projects_i AFTER INSERT ON draft_projects
BEGIN
 INSERT OR IGNORE INTO axi_versions(kind,item,subkey,stage,revision,payload,withdrawn) VALUES('project',NEW.slug,NEW.lang,'draft',NEW.revision,json_object('slug',NEW.slug,'lang',NEW.lang,'category',NEW.category,'status',NEW.status,'title',NEW.title,'description',NEW.description,'seo_title',NEW.seo_title,'seo_description',NEW.seo_description,'sort_order',NEW.sort_order),0);
 DELETE FROM axi_versions WHERE kind='project' AND item=NEW.slug AND subkey=NEW.lang AND stage='draft' AND id NOT IN (SELECT id FROM axi_versions WHERE kind='project' AND item=NEW.slug AND subkey=NEW.lang AND stage='draft' ORDER BY id DESC LIMIT 20);
END;
CREATE TRIGGER IF NOT EXISTS axi_versions_draft_projects_u AFTER UPDATE ON draft_projects WHEN NEW.revision<>OLD.revision
BEGIN
 INSERT OR IGNORE INTO axi_versions(kind,item,subkey,stage,revision,payload,withdrawn) VALUES('project',NEW.slug,NEW.lang,'draft',NEW.revision,json_object('slug',NEW.slug,'lang',NEW.lang,'category',NEW.category,'status',NEW.status,'title',NEW.title,'description',NEW.description,'seo_title',NEW.seo_title,'seo_description',NEW.seo_description,'sort_order',NEW.sort_order),0);
 DELETE FROM axi_versions WHERE kind='project' AND item=NEW.slug AND subkey=NEW.lang AND stage='draft' AND id NOT IN (SELECT id FROM axi_versions WHERE kind='project' AND item=NEW.slug AND subkey=NEW.lang AND stage='draft' ORDER BY id DESC LIMIT 20);
END;
INSERT OR IGNORE INTO axi_versions(kind,item,subkey,stage,revision,payload,withdrawn) SELECT 'project',slug,lang,'published',revision,json_object('slug',slug,'lang',lang,'category',category,'status',status,'title',title,'description',description,'seo_title',seo_title,'seo_description',seo_description,'sort_order',sort_order),0 FROM published_projects;
CREATE TRIGGER IF NOT EXISTS axi_versions_published_projects_i AFTER INSERT ON published_projects
BEGIN
 INSERT OR IGNORE INTO axi_versions(kind,item,subkey,stage,revision,payload,withdrawn) VALUES('project',NEW.slug,NEW.lang,'published',NEW.revision,json_object('slug',NEW.slug,'lang',NEW.lang,'category',NEW.category,'status',NEW.status,'title',NEW.title,'description',NEW.description,'seo_title',NEW.seo_title,'seo_description',NEW.seo_description,'sort_order',NEW.sort_order),0);
 DELETE FROM axi_versions WHERE kind='project' AND item=NEW.slug AND subkey=NEW.lang AND stage='published' AND id NOT IN (SELECT id FROM axi_versions WHERE kind='project' AND item=NEW.slug AND subkey=NEW.lang AND stage='published' ORDER BY id DESC LIMIT 20);
END;
CREATE TRIGGER IF NOT EXISTS axi_versions_published_projects_u AFTER UPDATE ON published_projects WHEN NEW.revision<>OLD.revision
BEGIN
 INSERT OR IGNORE INTO axi_versions(kind,item,subkey,stage,revision,payload,withdrawn) VALUES('project',NEW.slug,NEW.lang,'published',NEW.revision,json_object('slug',NEW.slug,'lang',NEW.lang,'category',NEW.category,'status',NEW.status,'title',NEW.title,'description',NEW.description,'seo_title',NEW.seo_title,'seo_description',NEW.seo_description,'sort_order',NEW.sort_order),0);
 DELETE FROM axi_versions WHERE kind='project' AND item=NEW.slug AND subkey=NEW.lang AND stage='published' AND id NOT IN (SELECT id FROM axi_versions WHERE kind='project' AND item=NEW.slug AND subkey=NEW.lang AND stage='published' ORDER BY id DESC LIMIT 20);
END;
INSERT OR IGNORE INTO axi_versions(kind,item,subkey,stage,revision,payload,withdrawn) SELECT 'page',page,field_key,stage,revision,json_object('en',en,'el',el),0 FROM axi_page_content;
CREATE TRIGGER IF NOT EXISTS axi_versions_axi_page_content_i AFTER INSERT ON axi_page_content
BEGIN
 INSERT OR IGNORE INTO axi_versions(kind,item,subkey,stage,revision,payload,withdrawn) VALUES('page',NEW.page,NEW.field_key,NEW.stage,NEW.revision,json_object('en',NEW.en,'el',NEW.el),0);
 DELETE FROM axi_versions WHERE kind='page' AND item=NEW.page AND subkey=NEW.field_key AND stage=NEW.stage AND id NOT IN (SELECT id FROM axi_versions WHERE kind='page' AND item=NEW.page AND subkey=NEW.field_key AND stage=NEW.stage ORDER BY id DESC LIMIT 20);
END;
CREATE TRIGGER IF NOT EXISTS axi_versions_axi_page_content_u AFTER UPDATE ON axi_page_content WHEN NEW.revision<>OLD.revision
BEGIN
 INSERT OR IGNORE INTO axi_versions(kind,item,subkey,stage,revision,payload,withdrawn) VALUES('page',NEW.page,NEW.field_key,NEW.stage,NEW.revision,json_object('en',NEW.en,'el',NEW.el),0);
 DELETE FROM axi_versions WHERE kind='page' AND item=NEW.page AND subkey=NEW.field_key AND stage=NEW.stage AND id NOT IN (SELECT id FROM axi_versions WHERE kind='page' AND item=NEW.page AND subkey=NEW.field_key AND stage=NEW.stage ORDER BY id DESC LIMIT 20);
END;
INSERT OR IGNORE INTO axi_versions(kind,item,subkey,stage,revision,payload,withdrawn) SELECT 'appearance','','',stage,revision,settings,0 FROM axi_appearance;
CREATE TRIGGER IF NOT EXISTS axi_versions_axi_appearance_i AFTER INSERT ON axi_appearance
BEGIN
 INSERT OR IGNORE INTO axi_versions(kind,item,subkey,stage,revision,payload,withdrawn) VALUES('appearance','','',NEW.stage,NEW.revision,NEW.settings,0);
 DELETE FROM axi_versions WHERE kind='appearance' AND item='' AND subkey='' AND stage=NEW.stage AND id NOT IN (SELECT id FROM axi_versions WHERE kind='appearance' AND item='' AND subkey='' AND stage=NEW.stage ORDER BY id DESC LIMIT 20);
END;
CREATE TRIGGER IF NOT EXISTS axi_versions_axi_appearance_u AFTER UPDATE ON axi_appearance WHEN NEW.revision<>OLD.revision
BEGIN
 INSERT OR IGNORE INTO axi_versions(kind,item,subkey,stage,revision,payload,withdrawn) VALUES('appearance','','',NEW.stage,NEW.revision,NEW.settings,0);
 DELETE FROM axi_versions WHERE kind='appearance' AND item='' AND subkey='' AND stage=NEW.stage AND id NOT IN (SELECT id FROM axi_versions WHERE kind='appearance' AND item='' AND subkey='' AND stage=NEW.stage ORDER BY id DESC LIMIT 20);
END;
INSERT OR IGNORE INTO axi_versions(kind,item,subkey,stage,revision,payload,withdrawn) SELECT 'layout',page,'',stage,revision,settings,0 FROM axi_layout;
CREATE TRIGGER IF NOT EXISTS axi_versions_axi_layout_i AFTER INSERT ON axi_layout
BEGIN
 INSERT OR IGNORE INTO axi_versions(kind,item,subkey,stage,revision,payload,withdrawn) VALUES('layout',NEW.page,'',NEW.stage,NEW.revision,NEW.settings,0);
 DELETE FROM axi_versions WHERE kind='layout' AND item=NEW.page AND subkey='' AND stage=NEW.stage AND id NOT IN (SELECT id FROM axi_versions WHERE kind='layout' AND item=NEW.page AND subkey='' AND stage=NEW.stage ORDER BY id DESC LIMIT 20);
END;
CREATE TRIGGER IF NOT EXISTS axi_versions_axi_layout_u AFTER UPDATE ON axi_layout WHEN NEW.revision<>OLD.revision
BEGIN
 INSERT OR IGNORE INTO axi_versions(kind,item,subkey,stage,revision,payload,withdrawn) VALUES('layout',NEW.page,'',NEW.stage,NEW.revision,NEW.settings,0);
 DELETE FROM axi_versions WHERE kind='layout' AND item=NEW.page AND subkey='' AND stage=NEW.stage AND id NOT IN (SELECT id FROM axi_versions WHERE kind='layout' AND item=NEW.page AND subkey='' AND stage=NEW.stage ORDER BY id DESC LIMIT 20);
END;
INSERT OR IGNORE INTO axi_versions(kind,item,subkey,stage,revision,payload,withdrawn) SELECT 'builder',slug,'',stage,revision,settings,withdrawn FROM axi_builder;
CREATE TRIGGER IF NOT EXISTS axi_versions_axi_builder_i AFTER INSERT ON axi_builder
BEGIN
 INSERT OR IGNORE INTO axi_versions(kind,item,subkey,stage,revision,payload,withdrawn) VALUES('builder',NEW.slug,'',NEW.stage,NEW.revision,NEW.settings,NEW.withdrawn);
 DELETE FROM axi_versions WHERE kind='builder' AND item=NEW.slug AND subkey='' AND stage=NEW.stage AND id NOT IN (SELECT id FROM axi_versions WHERE kind='builder' AND item=NEW.slug AND subkey='' AND stage=NEW.stage ORDER BY id DESC LIMIT 20);
END;
CREATE TRIGGER IF NOT EXISTS axi_versions_axi_builder_u AFTER UPDATE ON axi_builder WHEN NEW.revision<>OLD.revision
BEGIN
 INSERT OR IGNORE INTO axi_versions(kind,item,subkey,stage,revision,payload,withdrawn) VALUES('builder',NEW.slug,'',NEW.stage,NEW.revision,NEW.settings,NEW.withdrawn);
 DELETE FROM axi_versions WHERE kind='builder' AND item=NEW.slug AND subkey='' AND stage=NEW.stage AND id NOT IN (SELECT id FROM axi_versions WHERE kind='builder' AND item=NEW.slug AND subkey='' AND stage=NEW.stage ORDER BY id DESC LIMIT 20);
END;
INSERT OR IGNORE INTO axi_versions(kind,item,subkey,stage,revision,payload,withdrawn) SELECT 'navigation','','',stage,revision,settings,0 FROM axi_navigation;
CREATE TRIGGER IF NOT EXISTS axi_versions_axi_navigation_i AFTER INSERT ON axi_navigation
BEGIN
 INSERT OR IGNORE INTO axi_versions(kind,item,subkey,stage,revision,payload,withdrawn) VALUES('navigation','','',NEW.stage,NEW.revision,NEW.settings,0);
 DELETE FROM axi_versions WHERE kind='navigation' AND item='' AND subkey='' AND stage=NEW.stage AND id NOT IN (SELECT id FROM axi_versions WHERE kind='navigation' AND item='' AND subkey='' AND stage=NEW.stage ORDER BY id DESC LIMIT 20);
END;
CREATE TRIGGER IF NOT EXISTS axi_versions_axi_navigation_u AFTER UPDATE ON axi_navigation WHEN NEW.revision<>OLD.revision
BEGIN
 INSERT OR IGNORE INTO axi_versions(kind,item,subkey,stage,revision,payload,withdrawn) VALUES('navigation','','',NEW.stage,NEW.revision,NEW.settings,0);
 DELETE FROM axi_versions WHERE kind='navigation' AND item='' AND subkey='' AND stage=NEW.stage AND id NOT IN (SELECT id FROM axi_versions WHERE kind='navigation' AND item='' AND subkey='' AND stage=NEW.stage ORDER BY id DESC LIMIT 20);
END;
