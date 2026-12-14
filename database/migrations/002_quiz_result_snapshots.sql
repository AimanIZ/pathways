CREATE TABLE IF NOT EXISTS quiz_result_snapshots (
  attempt_id INT NOT NULL PRIMARY KEY,
  result_snapshot LONGTEXT NOT NULL,
  CONSTRAINT fk_result_snapshot_attempt FOREIGN KEY (attempt_id) REFERENCES quiz_attempts(id) ON DELETE CASCADE
) ENGINE=InnoDB;
