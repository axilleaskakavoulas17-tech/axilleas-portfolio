CREATE TABLE IF NOT EXISTS axi_analytics_daily (
 day TEXT NOT NULL CHECK(length(day)=10),
 path TEXT NOT NULL CHECK(length(path) BETWEEN 1 AND 110),
 views INTEGER NOT NULL DEFAULT 1 CHECK(views BETWEEN 1 AND 2147483647),
 PRIMARY KEY(day,path)
);
CREATE TRIGGER IF NOT EXISTS axi_analytics_retention AFTER INSERT ON axi_analytics_daily
BEGIN
 DELETE FROM axi_analytics_daily WHERE day<date(NEW.day,'-89 days');
END;
