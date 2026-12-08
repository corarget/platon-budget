-- Store archive link metadata only. Report contents stay in private Google Docs.
CREATE TABLE IF NOT EXISTS work_report_tabs (
  kind TEXT NOT NULL CHECK(kind IN ('morning','evening','weekly')),
  report_date TEXT NOT NULL CHECK(length(report_date)=10),
  tab_id TEXT NOT NULL CHECK(length(tab_id) BETWEEN 1 AND 128),
  PRIMARY KEY(kind, report_date)
);
