CREATE TABLE IF NOT EXISTS demo_handoffs (
  id CHAR(36) NOT NULL PRIMARY KEY,
  expires_at DATETIME NOT NULL,
  INDEX idx_demo_handoffs_expiry (expires_at)
) ENGINE=InnoDB;
