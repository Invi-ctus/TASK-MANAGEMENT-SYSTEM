import { pool } from '../config/db.js';

// Idempotent migration to bring an existing database up to date with the latest
// schema (team chat + subtask assignment). Safe to run multiple times.
async function columnExists(table, column) {
  const [rows] = await pool.query(
    `SELECT 1 FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, column]
  );
  return rows.length > 0;
}

async function run() {
  console.log('> Running migrations...');

  if (!(await columnExists('subtasks', 'assigned_to'))) {
    console.log('  - Adding subtasks.assigned_to');
    await pool.query(`ALTER TABLE subtasks ADD COLUMN assigned_to BIGINT UNSIGNED NULL AFTER position`);
    await pool.query(`ALTER TABLE subtasks ADD KEY idx_subtask_assignee (assigned_to)`);
    await pool.query(
      `ALTER TABLE subtasks ADD CONSTRAINT fk_subtask_assignee
         FOREIGN KEY (assigned_to) REFERENCES users (id) ON DELETE SET NULL`
    );
  } else {
    console.log('  - subtasks.assigned_to already present');
  }

  console.log('  - Ensuring team_messages table');
  await pool.query(`
    CREATE TABLE IF NOT EXISTS team_messages (
      id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      team_id    BIGINT UNSIGNED NOT NULL,
      sender_id  BIGINT UNSIGNED NOT NULL,
      body       VARCHAR(2000)   NOT NULL,
      created_at DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_msg_team (team_id, id),
      CONSTRAINT fk_msg_team   FOREIGN KEY (team_id)   REFERENCES teams (id) ON DELETE CASCADE,
      CONSTRAINT fk_msg_sender FOREIGN KEY (sender_id) REFERENCES users (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  console.log('  - Ensuring weekly_reports tables');
  await pool.query(`
    CREATE TABLE IF NOT EXISTS weekly_reports (
      id                  BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      member_id           BIGINT UNSIGNED NOT NULL,
      week_ending         DATE            NOT NULL,
      tasks_completed     TEXT            NULL,
      tasks_in_progress   TEXT            NULL,
      next_week_tasks     TEXT            NULL,
      problems_challenges TEXT            NULL,
      supervisor_comment  TEXT            NULL,
      supervisor_id       BIGINT UNSIGNED NULL,
      commented_at        DATETIME        NULL,
      submitted_at        DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at          DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_weekly_member_week (member_id, week_ending),
      KEY idx_weekly_week (week_ending),
      CONSTRAINT fk_weekly_member     FOREIGN KEY (member_id)     REFERENCES users (id) ON DELETE CASCADE,
      CONSTRAINT fk_weekly_supervisor FOREIGN KEY (supervisor_id) REFERENCES users (id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS weekly_report_files (
      id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      report_id     BIGINT UNSIGNED NOT NULL,
      original_name VARCHAR(255)    NOT NULL,
      stored_name   VARCHAR(255)    NOT NULL,
      mime_type     VARCHAR(120)    NOT NULL,
      size_bytes    BIGINT UNSIGNED NOT NULL DEFAULT 0,
      uploaded_at   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_wfile_report (report_id),
      CONSTRAINT fk_wfile_report FOREIGN KEY (report_id) REFERENCES weekly_reports (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  console.log('> Migrations complete.');
  await pool.end();
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
