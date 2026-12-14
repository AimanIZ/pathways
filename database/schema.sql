-- ============================================================================
--  A WEB-BASED PROGRESSION SYSTEM FOR PROGRAMMING SKILL DEVELOPMENT
--  USING COMPETENCY-GATED PROGRESSION
--  Database schema (MySQL / MariaDB) — matches the ERD in the FYP report
--  (Fig 3.8: Users, Tracks, Phases, Content, QuizQuestions, QuizAttempts,
--   Notifications, plus supporting relation tables)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS progression_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE progression_db;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS curriculum_updates;
DROP TABLE IF EXISTS quiz_result_snapshots;
DROP TABLE IF EXISTS quiz_sessions;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS activity_log;
DROP TABLE IF EXISTS quiz_attempts;
DROP TABLE IF EXISTS quiz_questions;
DROP TABLE IF EXISTS phase_progress;
DROP TABLE IF EXISTS content_progress;
DROP TABLE IF EXISTS content;
DROP TABLE IF EXISTS enrollments;
DROP TABLE IF EXISTS phases;
DROP TABLE IF EXISTS tracks;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

-- ────────────────────────────────────────────────────────────────────────────
-- USERS — learner / admin accounts
-- ────────────────────────────────────────────────────────────────────────────
CREATE TABLE users (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  name              VARCHAR(100)  NOT NULL,
  email             VARCHAR(150)  NOT NULL UNIQUE,
  password_hash     VARCHAR(255)  NOT NULL,
  role              ENUM('learner','admin') NOT NULL DEFAULT 'learner',
  -- email notification preferences (default: all on)
  notify_inactivity TINYINT(1)    NOT NULL DEFAULT 1,
  notify_milestones TINYINT(1)    NOT NULL DEFAULT 1,
  notify_weekly     TINYINT(1)    NOT NULL DEFAULT 1,
  last_active_at    DATETIME      NULL,
  created_at        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_users_role (role),
  INDEX idx_users_active (last_active_at)
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────────────────────
-- TRACKS — e.g. C Programming, Web Development
-- ────────────────────────────────────────────────────────────────────────────
CREATE TABLE tracks (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  description TEXT         NOT NULL,
  icon        VARCHAR(16)  NOT NULL DEFAULT '🧭',
  sort_order  INT          NOT NULL DEFAULT 0
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────────────────────
-- PHASES — three consecutive phases per track
--   (Foundations → Core Concepts → Applied Practice)
-- ────────────────────────────────────────────────────────────────────────────
CREATE TABLE phases (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  track_id     INT NOT NULL,
  name         VARCHAR(100) NOT NULL,
  phase_order  TINYINT      NOT NULL,
  description  TEXT         NOT NULL,
  pass_score   TINYINT      NOT NULL DEFAULT 70,   -- % needed to pass the gate
  quiz_size    TINYINT      NOT NULL DEFAULT 10,   -- questions per quiz
  UNIQUE KEY uq_phase (track_id, phase_order),
  CONSTRAINT fk_phase_track FOREIGN KEY (track_id)
    REFERENCES tracks(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────────────────────
-- ENROLLMENTS — Users ⇄ Tracks (a user may enroll in several tracks)
-- ────────────────────────────────────────────────────────────────────────────
CREATE TABLE enrollments (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  track_id   INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_enroll (user_id, track_id),
  CONSTRAINT fk_enroll_user  FOREIGN KEY (user_id)  REFERENCES users(id)  ON DELETE CASCADE,
  CONSTRAINT fk_enroll_track FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────────────────────
-- CONTENT — curated multi-source resources per phase
--   (YouTube / freeCodeCamp videos, MDN & GeeksforGeeks articles, practice)
--   `topic` + `depth` + `resource_type` feed the WDM remedial recommender.
-- ────────────────────────────────────────────────────────────────────────────
CREATE TABLE content (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  phase_id      INT NOT NULL,
  title         VARCHAR(200) NOT NULL,
  source        VARCHAR(50)  NOT NULL,              -- YouTube, freeCodeCamp, MDN Web Docs, GeeksforGeeks, Reference, Practice
  url           TEXT         NOT NULL,
  resource_type ENUM('video','article','practice') NOT NULL DEFAULT 'article',
  topic         VARCHAR(100) NOT NULL,              -- WDM criterion: topic match
  depth         TINYINT      NOT NULL DEFAULT 2,    -- 1 (intro) … 5 (deep)
  sort_order    INT          NOT NULL DEFAULT 0,
  active        TINYINT(1)   NOT NULL DEFAULT 1,
  CONSTRAINT fk_content_phase FOREIGN KEY (phase_id) REFERENCES phases(id) ON DELETE CASCADE,
  INDEX idx_content_phase (phase_id)
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────────────────────
-- CONTENT_PROGRESS — which content items a learner has completed
-- ────────────────────────────────────────────────────────────────────────────
CREATE TABLE content_progress (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  user_id      INT NOT NULL,
  content_id   INT NOT NULL,
  completed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_cprogress (user_id, content_id),
  CONSTRAINT fk_cprog_user   FOREIGN KEY (user_id)    REFERENCES users(id)   ON DELETE CASCADE,
  CONSTRAINT fk_cprog_content FOREIGN KEY (content_id) REFERENCES content(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────────────────────
-- PHASE_PROGRESS — competency-gate state per user per phase
--   status: locked → unlocked → in_progress → passed
--   time_spent_seconds feeds the WDM "time on content" criterion.
-- ────────────────────────────────────────────────────────────────────────────
CREATE TABLE phase_progress (
  id                 INT AUTO_INCREMENT PRIMARY KEY,
  user_id            INT NOT NULL,
  track_id           INT NOT NULL,
  phase_id           INT NOT NULL,
  status             ENUM('locked','unlocked','in_progress','passed') NOT NULL DEFAULT 'locked',
  time_spent_seconds INT NOT NULL DEFAULT 0,
  last_active_at     DATETIME NULL,
  passed_at          DATETIME NULL,
  UNIQUE KEY uq_pphase (user_id, phase_id),
  CONSTRAINT fk_pp_user  FOREIGN KEY (user_id)  REFERENCES users(id)  ON DELETE CASCADE,
  CONSTRAINT fk_pp_track FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE,
  CONSTRAINT fk_pp_phase FOREIGN KEY (phase_id) REFERENCES phases(id) ON DELETE CASCADE,
  INDEX idx_pp_user (user_id, track_id)
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────────────────────
-- QUIZ_QUESTIONS — the question bank per phase (randomised at quiz time)
-- ────────────────────────────────────────────────────────────────────────────
CREATE TABLE quiz_questions (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  phase_id      INT NOT NULL,
  question_text TEXT NOT NULL,
  option_a      TEXT NOT NULL,
  option_b      TEXT NOT NULL,
  option_c      TEXT NOT NULL,
  option_d      TEXT NOT NULL,
  correct_index TINYINT NOT NULL,                   -- 0 = A, 1 = B, 2 = C, 3 = D
  topic         VARCHAR(100) NOT NULL,              -- WDM criterion: weakest-topic detection
  active        TINYINT(1) NOT NULL DEFAULT 1,
  CONSTRAINT fk_qq_phase FOREIGN KEY (phase_id) REFERENCES phases(id) ON DELETE CASCADE,
  INDEX idx_qq_phase (phase_id)
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────────────────────
-- QUIZ_ATTEMPTS — every attempt is stored; score/time/wrong-topics are the
--   inputs the Weighted Decision Matrix consumes on a failed attempt.
-- ────────────────────────────────────────────────────────────────────────────
CREATE TABLE quiz_attempts (
  id                 INT AUTO_INCREMENT PRIMARY KEY,
  user_id            INT NOT NULL,
  phase_id           INT NOT NULL,
  score              INT NOT NULL,
  total              INT NOT NULL,
  percentage         INT NOT NULL,
  passed             TINYINT(1) NOT NULL,
  time_taken_seconds INT NOT NULL DEFAULT 0,
  wrong_topics       TEXT NULL,                     -- JSON array of topics missed
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_qa_user  FOREIGN KEY (user_id)  REFERENCES users(id)  ON DELETE CASCADE,
  CONSTRAINT fk_qa_phase FOREIGN KEY (phase_id) REFERENCES phases(id) ON DELETE CASCADE,
  INDEX idx_qa_user (user_id)
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────────────────────
-- ACTIVITY_LOG — powers streaks, inactivity detection, and completion ETA
-- ────────────────────────────────────────────────────────────────────────────
CREATE TABLE activity_log (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  activity   VARCHAR(50) NOT NULL,   -- login | enroll | content_complete | study | quiz
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_act_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_act_user_date (user_id, created_at)
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────────────────────
-- NOTIFICATIONS — audit trail of every email the system dispatched
-- ────────────────────────────────────────────────────────────────────────────
CREATE TABLE notifications (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  type       ENUM('inactivity','milestone','weekly') NOT NULL,
  subject    VARCHAR(200) NOT NULL,
  body       TEXT NOT NULL,
  sent_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_notif_user (user_id, type)
) ENGINE=InnoDB;
