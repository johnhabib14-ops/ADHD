use rusqlite::{params, Connection, Result};
use std::fs;
use std::path::PathBuf;

pub fn default_db_path() -> PathBuf {
    let base = dirs::data_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("dcait-1");
    fs::create_dir_all(&base).ok();
    base.join("dcait.sqlite")
}

pub fn open_and_migrate(path: &PathBuf) -> Result<Connection> {
    let conn = Connection::open(path)?;
    conn.execute_batch(
        r#"
        PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS sessions (
          session_id TEXT PRIMARY KEY,
          participant_id TEXT,
          assessment_version TEXT NOT NULL,
          task_version TEXT NOT NULL,
          condition_order TEXT NOT NULL,
          random_seed INTEGER NOT NULL,
          critical_stimulus_id TEXT NOT NULL,
          state TEXT NOT NULL,
          technical_valid INTEGER NOT NULL DEFAULT 1,
          completion_status TEXT NOT NULL,
          practice_attempts_vigilance INTEGER DEFAULT 0,
          practice_attempts_inhibition INTEGER DEFAULT 0,
          instruction_comprehension_flag INTEGER DEFAULT 0,
          display_refresh_rate REAL,
          operating_system TEXT,
          device_information TEXT,
          keyboard_information TEXT,
          session_sequence INTEGER NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          completed_at TEXT
        );

        CREATE TABLE IF NOT EXISTS blocks (
          block_id TEXT PRIMARY KEY,
          session_id TEXT NOT NULL REFERENCES sessions(session_id),
          condition TEXT NOT NULL,
          block_number INTEGER NOT NULL,
          checkpoint_written_at TEXT,
          completed INTEGER NOT NULL DEFAULT 0,
          UNIQUE(session_id, condition, block_number)
        );

        CREATE TABLE IF NOT EXISTS trials (
          trial_id TEXT PRIMARY KEY,
          session_id TEXT NOT NULL,
          condition TEXT NOT NULL,
          block_number INTEGER NOT NULL,
          trial_number INTEGER NOT NULL,
          trial_number_within_block INTEGER NOT NULL,
          is_practice INTEGER NOT NULL DEFAULT 0,
          stimulus_id TEXT NOT NULL,
          stimulus_shape TEXT NOT NULL,
          stimulus_internal_feature TEXT NOT NULL,
          critical_stimulus INTEGER NOT NULL,
          target_status INTEGER NOT NULL,
          trial_type TEXT NOT NULL,
          planned_onset_time REAL,
          actual_onset_time REAL,
          onset_timing_error REAL,
          stimulus_offset_time REAL,
          interstimulus_interval INTEGER NOT NULL,
          expected_response INTEGER NOT NULL,
          response_made INTEGER NOT NULL,
          response_key TEXT,
          response_timestamp REAL,
          reaction_time_ms REAL,
          response_classification TEXT,
          accuracy INTEGER,
          premature_response INTEGER NOT NULL DEFAULT 0,
          late_response INTEGER NOT NULL DEFAULT 0,
          repeated_response INTEGER NOT NULL DEFAULT 0,
          repeated_response_count INTEGER NOT NULL DEFAULT 0,
          focus_status TEXT,
          application_state TEXT,
          payload_json TEXT,
          UNIQUE(session_id, condition, trial_number, is_practice)
        );

        CREATE TABLE IF NOT EXISTS trial_events (
          event_id TEXT PRIMARY KEY,
          trial_id TEXT,
          session_id TEXT NOT NULL,
          event_type TEXT NOT NULL,
          timestamp_ms REAL NOT NULL,
          payload_json TEXT
        );

        CREATE TABLE IF NOT EXISTS validity_flags (
          flag_id TEXT PRIMARY KEY,
          session_id TEXT NOT NULL,
          flag_code TEXT NOT NULL,
          severity TEXT NOT NULL,
          detail TEXT,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS session_scores (
          session_id TEXT PRIMARY KEY,
          scores_json TEXT NOT NULL,
          scored_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS acceptance_runs (
          run_id TEXT PRIMARY KEY,
          payload_json TEXT NOT NULL,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS manual_acceptance_state (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          payload_json TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        "#,
    )?;
    // Best-effort additive columns for version freeze stamps
    let _ = conn.execute_batch(
        r#"
        ALTER TABLE sessions ADD COLUMN generator_version TEXT;
        ALTER TABLE sessions ADD COLUMN scoring_version TEXT;
        ALTER TABLE sessions ADD COLUMN validity_rules_version TEXT;
        ALTER TABLE sessions ADD COLUMN report_version TEXT;
        ALTER TABLE sessions ADD COLUMN database_schema_version TEXT;
        "#,
    );
    Ok(conn)
}

pub fn upsert_block(
    conn: &Connection,
    block_id: &str,
    session_id: &str,
    condition: &str,
    block_number: i64,
    completed: bool,
    checkpoint_written_at: &str,
) -> Result<()> {
    conn.execute(
        r#"
        INSERT INTO blocks (block_id, session_id, condition, block_number, checkpoint_written_at, completed)
        VALUES (?1, ?2, ?3, ?4, ?5, ?6)
        ON CONFLICT(session_id, condition, block_number) DO UPDATE SET
          checkpoint_written_at=excluded.checkpoint_written_at,
          completed=excluded.completed
        "#,
        params![
            block_id,
            session_id,
            condition,
            block_number,
            checkpoint_written_at,
            completed as i64
        ],
    )?;
    Ok(())
}
