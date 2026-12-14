-- Additive: preserves all existing users, content, attempts and progress.
-- Run against the configured database. Safe to run more than once.
CREATE TABLE IF NOT EXISTS quiz_sessions (
  id CHAR(36) NOT NULL PRIMARY KEY,
  user_id INT NOT NULL,
  phase_id INT NOT NULL,
  questions_snapshot LONGTEXT NOT NULL,
  pass_score TINYINT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NOT NULL,
  submitted_at DATETIME NULL,
  result_id INT NULL,
  CONSTRAINT fk_session_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_session_phase FOREIGN KEY (phase_id) REFERENCES phases(id) ON DELETE CASCADE,
  CONSTRAINT fk_session_result FOREIGN KEY (result_id) REFERENCES quiz_attempts(id) ON DELETE SET NULL,
  INDEX idx_session_user_phase (user_id, phase_id)
) ENGINE=InnoDB;
