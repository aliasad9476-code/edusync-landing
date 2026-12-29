-- EduSync personal LMS | MySQL Community Server 8.0.18+ | MySQL Workbench
-- Connect to your local server. Open this file in the SQL editor.
-- Run the entire script with nothing selected. Refresh SCHEMAS afterwards.
-- This creates missing tables and refreshes three report views. It never drops tables.
-- Run on a new schema or on an existing copy of this exact EduSync schema.
-- Dates of study activities are in Pakistan time. BIGINT instants use Unix milliseconds.

CREATE DATABASE IF NOT EXISTS edusync_lms
  DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE edusync_lms;
SET NAMES utf8mb4;

-- 1. Student accounts and access
CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) PRIMARY KEY,
  email VARCHAR(254) COLLATE utf8mb4_0900_as_cs UNIQUE,
  name VARCHAR(40) NOT NULL,
  password VARCHAR(180) COLLATE utf8mb4_bin COMMENT 'Salted scrypt credential',
  guardian VARCHAR(254),
  created BIGINT NOT NULL,
  activated BIGINT,
  trial_end BIGINT,
  paid_end BIGINT,
  cancelled BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'Disable expiry notice',
  sample_until BIGINT,
  weekly_goal SMALLINT UNSIGNED NOT NULL DEFAULT 5,
  reminders BOOLEAN NOT NULL DEFAULT FALSE,
  path ENUM('sample','trial','demo') NOT NULL DEFAULT 'trial',
  CHECK (weekly_goal BETWEEN 1 AND 100),
  INDEX ix_sample_expiry (sample_until)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sessions (
  digest CHAR(64) PRIMARY KEY,
  owner CHAR(36) NOT NULL,
  expires BIGINT NOT NULL,
  INDEX ix_session_expiry (expires),
  CONSTRAINT session_student FOREIGN KEY (owner) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS tokens (
  digest CHAR(64) PRIMARY KEY,
  owner CHAR(36) NOT NULL,
  kind ENUM('confirm','reset') NOT NULL,
  expires BIGINT NOT NULL,
  UNIQUE KEY one_token (owner,kind),
  CONSTRAINT token_student FOREIGN KEY (owner) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 2. Study records. A composite foreign key ties each subject to its own student.
CREATE TABLE IF NOT EXISTS subjects (
  id CHAR(36) PRIMARY KEY,
  owner CHAR(36) NOT NULL,
  title VARCHAR(48) NOT NULL,
  color ENUM('teal','blue','violet','amber','rose','green') NOT NULL,
  updated BIGINT NOT NULL,
  UNIQUE KEY uq_subject_student (owner,id),
  UNIQUE KEY uq_subject_name (owner,title),
  CONSTRAINT subject_student FOREIGN KEY (owner) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS tasks (
  id CHAR(36) PRIMARY KEY,
  owner CHAR(36) NOT NULL,
  subject CHAR(36),
  title VARCHAR(105) NOT NULL,
  task_type ENUM('Homework','Assignment','Exam','Revision','Other') NOT NULL,
  priority ENUM('High','Normal','Low') NOT NULL,
  due_date DATE NOT NULL,
  due_time TIME NOT NULL,
  reminder SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  description TEXT NOT NULL,
  completed_at BIGINT,
  updated BIGINT NOT NULL,
  INDEX ix_deadlines (owner,due_date,due_time),
  CHECK (reminder IN (0,15,30,60,1440)),
  CONSTRAINT task_student FOREIGN KEY (owner) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT task_subject FOREIGN KEY (owner,subject) REFERENCES subjects(owner,id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS study_sessions (
  id CHAR(36) PRIMARY KEY,
  owner CHAR(36) NOT NULL,
  subject CHAR(36),
  title VARCHAR(105) NOT NULL,
  study_date DATE NOT NULL,
  start_time TIME NOT NULL,
  duration SMALLINT UNSIGNED NOT NULL,
  reminder SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  description TEXT NOT NULL,
  completed_at BIGINT,
  updated BIGINT NOT NULL,
  CHECK (duration BETWEEN 5 AND 480),
  CHECK (reminder IN (0,15,30,60,1440)),
  INDEX ix_timetable (owner,study_date,start_time),
  CONSTRAINT study_student FOREIGN KEY (owner) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT study_subject FOREIGN KEY (owner,subject) REFERENCES subjects(owner,id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notes (
  id CHAR(36) PRIMARY KEY,
  owner CHAR(36) NOT NULL,
  subject CHAR(36),
  title VARCHAR(105) NOT NULL,
  body MEDIUMTEXT NOT NULL,
  pinned BOOLEAN NOT NULL DEFAULT FALSE,
  updated BIGINT NOT NULL,
  CONSTRAINT note_student FOREIGN KEY (owner) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT note_subject FOREIGN KEY (owner,subject) REFERENCES subjects(owner,id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS files (
  id CHAR(36) PRIMARY KEY,
  note CHAR(36) NOT NULL,
  name VARCHAR(100) NOT NULL,
  mime ENUM('pdf','jpg','jpeg','png','txt') NOT NULL,
  content MEDIUMBLOB NOT NULL,
  CONSTRAINT file_note FOREIGN KEY (note) REFERENCES notes(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS goals (
  id CHAR(36) PRIMARY KEY,
  owner CHAR(36) NOT NULL,
  subject CHAR(36),
  title VARCHAR(105) NOT NULL,
  target_date DATE NOT NULL,
  target SMALLINT UNSIGNED NOT NULL,
  progress SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  unit VARCHAR(25) NOT NULL,
  updated BIGINT NOT NULL,
  CHECK (target BETWEEN 1 AND 9999 AND progress <= target),
  CONSTRAINT goal_student FOREIGN KEY (owner) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT goal_subject FOREIGN KEY (owner,subject) REFERENCES subjects(owner,id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 3. Quizzes. Answer positions start at zero.
CREATE TABLE IF NOT EXISTS quizzes (
  id CHAR(36) PRIMARY KEY,
  owner CHAR(36) NOT NULL,
  subject CHAR(36),
  title VARCHAR(105) NOT NULL,
  updated BIGINT NOT NULL,
  UNIQUE KEY uq_quiz_student (owner,id),
  CONSTRAINT quiz_student FOREIGN KEY (owner) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT quiz_subject FOREIGN KEY (owner,subject) REFERENCES subjects(owner,id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS quiz_questions (
  quiz CHAR(36) NOT NULL,
  question_no TINYINT UNSIGNED NOT NULL,
  prompt VARCHAR(300) NOT NULL,
  answer_options JSON NOT NULL,
  correct_index TINYINT UNSIGNED NOT NULL,
  PRIMARY KEY (quiz,question_no),
  CHECK (question_no BETWEEN 1 AND 25),
  CHECK (JSON_TYPE(answer_options) = 'ARRAY' AND JSON_LENGTH(answer_options) BETWEEN 2 AND 4),
  CHECK (correct_index < JSON_LENGTH(answer_options)),
  CONSTRAINT question_quiz FOREIGN KEY (quiz) REFERENCES quizzes(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS quiz_attempts (
  id CHAR(36) PRIMARY KEY,
  owner CHAR(36) NOT NULL,
  quiz CHAR(36) NOT NULL,
  title VARCHAR(105) NOT NULL,
  score TINYINT UNSIGNED NOT NULL,
  total TINYINT UNSIGNED NOT NULL,
  answers JSON NOT NULL,
  attempted_on DATE NOT NULL,
  updated BIGINT NOT NULL,
  CHECK (total BETWEEN 1 AND 25 AND score <= total),
  CHECK (JSON_TYPE(answers) = 'ARRAY' AND JSON_LENGTH(answers) = total),
  CONSTRAINT attempt_quiz FOREIGN KEY (owner,quiz) REFERENCES quizzes(owner,id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4. Demo reservations and payments. Inactive rows have NULL unique keys.
CREATE TABLE IF NOT EXISTS bookings (
  id CHAR(36) PRIMARY KEY,
  name VARCHAR(40) NOT NULL,
  email VARCHAR(254) COLLATE utf8mb4_0900_as_cs NOT NULL,
  slot BIGINT NOT NULL,
  digest CHAR(64) NOT NULL UNIQUE,
  created BIGINT NOT NULL,
  status ENUM('booked','cancelled','joined') NOT NULL DEFAULT 'booked',
  reserved_slot BIGINT GENERATED ALWAYS AS (IF(status='booked',slot,NULL)) STORED,
  UNIQUE KEY one_booking_per_slot (reserved_slot),
  INDEX ix_booking_email (email,status,slot)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS orders (
  id CHAR(36) PRIMARY KEY,
  owner CHAR(36) NOT NULL,
  created BIGINT NOT NULL,
  amount INT UNSIGNED NOT NULL COMMENT 'Whole PKR',
  mode ENUM('sandbox','manual') NOT NULL,
  status ENUM('pending','paid','cancelled') NOT NULL,
  link TEXT,
  reference VARCHAR(150) COLLATE utf8mb4_bin UNIQUE,
  paid_at BIGINT,
  valid_until BIGINT,
  pending_for CHAR(36) GENERATED ALWAYS AS (IF(status='pending',owner,NULL)) VIRTUAL,
  UNIQUE KEY one_open_invoice (pending_for),
  INDEX ix_order_history (owner,created),
  CONSTRAINT order_student FOREIGN KEY (owner) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5. Support and reminders
CREATE TABLE IF NOT EXISTS tickets (
  id CHAR(36) PRIMARY KEY,
  owner CHAR(36) NOT NULL,
  category ENUM('Account','Study tools','Billing','Other') NOT NULL,
  body TEXT NOT NULL,
  created BIGINT NOT NULL,
  reply TEXT,
  CONSTRAINT ticket_student FOREIGN KEY (owner) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS outbox (
  id CHAR(36) PRIMARY KEY,
  owner CHAR(36),
  recipient VARCHAR(254) COLLATE utf8mb4_0900_as_cs NOT NULL,
  subject VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  created BIGINT NOT NULL,
  sent BIGINT,
  attempts SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  next_attempt BIGINT NOT NULL DEFAULT 0,
  seq BIGINT UNSIGNED NOT NULL AUTO_INCREMENT UNIQUE,
  INDEX ix_mail_due (sent,next_attempt),
  CONSTRAINT mail_student FOREIGN KEY (owner) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS alerts (
  owner CHAR(36) NOT NULL,
  event_key VARCHAR(128) NOT NULL,
  PRIMARY KEY (owner,event_key),
  CONSTRAINT alert_student FOREIGN KEY (owner) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Reports for Workbench. These omit passwords, contact details and private links.
CREATE OR REPLACE SQL SECURITY INVOKER VIEW v_student_progress AS
SELECT u.id AS student_id, u.name AS student_name, u.path AS entry_path,
       COUNT(t.id) AS task_count, COUNT(t.completed_at) AS finished_tasks,
       COUNT(t.id)-COUNT(t.completed_at) AS open_tasks,
       COALESCE(ROUND(100*COUNT(t.completed_at)/NULLIF(COUNT(t.id),0),1),0) AS percent_complete
FROM users AS u LEFT JOIN tasks AS t ON t.owner=u.id
GROUP BY u.id, u.name, u.path;

CREATE OR REPLACE SQL SECURITY INVOKER VIEW v_task_list AS
SELECT u.id AS student_id, u.name AS student_name, u.path AS entry_path,
       COALESCE(s.title,'General') AS subject_name, t.title AS task_title,
       t.task_type, t.priority, t.due_date, t.due_time,
       IF(t.completed_at IS NULL,'Open','Complete') AS task_status
FROM tasks AS t JOIN users AS u ON u.id=t.owner
LEFT JOIN subjects AS s ON s.id=t.subject AND s.owner=t.owner;

CREATE OR REPLACE SQL SECURITY INVOKER VIEW v_quiz_results AS
SELECT u.id AS student_id, u.name AS student_name, u.path AS entry_path,
       a.title AS quiz_title, a.score, a.total,
       ROUND(100*a.score/a.total,1) AS percentage, a.attempted_on
FROM quiz_attempts AS a JOIN users AS u ON u.id=a.owner;

SELECT DATABASE() AS active_database, VERSION() AS mysql_version;
SHOW FULL TABLES;
