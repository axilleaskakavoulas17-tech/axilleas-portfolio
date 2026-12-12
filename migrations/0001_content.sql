-- Apply once to intended D1 database. No credentials.
CREATE TABLE IF NOT EXISTS published_projects (
 slug TEXT NOT NULL CHECK(length(slug) BETWEEN 1 AND 100 AND slug NOT GLOB '*[^a-z0-9-]*'),
 lang TEXT NOT NULL CHECK(lang IN ('en','el')),
 category TEXT NOT NULL CHECK(category IN ('software','hardware')),
 status TEXT NOT NULL CHECK(status IN ('completed','in-progress','concept','experimental')),
 title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 180),
 description TEXT NOT NULL CHECK(length(description) BETWEEN 1 AND 12000),
 seo_title TEXT NOT NULL CHECK(length(seo_title) BETWEEN 1 AND 180),
 seo_description TEXT NOT NULL CHECK(length(seo_description) BETWEEN 1 AND 500),
 sort_order INTEGER NOT NULL DEFAULT 0,
 revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(slug,lang)
);
CREATE TABLE IF NOT EXISTS draft_projects (
 slug TEXT NOT NULL CHECK(length(slug) BETWEEN 1 AND 100 AND slug NOT GLOB '*[^a-z0-9-]*'),
 lang TEXT NOT NULL CHECK(lang IN ('en','el')),
 category TEXT NOT NULL CHECK(category IN ('software','hardware')),
 status TEXT NOT NULL CHECK(status IN ('completed','in-progress','concept','experimental')),
 title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 180),
 description TEXT NOT NULL CHECK(length(description) BETWEEN 1 AND 12000),
 seo_title TEXT NOT NULL CHECK(length(seo_title) BETWEEN 1 AND 180),
 seo_description TEXT NOT NULL CHECK(length(seo_description) BETWEEN 1 AND 500),
 sort_order INTEGER NOT NULL DEFAULT 0,
 revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(slug,lang)
);
CREATE INDEX IF NOT EXISTS published_projects_order ON published_projects(lang,sort_order,slug);
