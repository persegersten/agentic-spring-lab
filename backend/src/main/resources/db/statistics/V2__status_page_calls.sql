ALTER TABLE statistics_tracking ADD COLUMN status_page_calls BIGINT NOT NULL DEFAULT 0 CHECK (status_page_calls >= 0);
