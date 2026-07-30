use crate::db;
use crate::{AppState, SessionRow};
use chrono::Utc;
use rusqlite::params;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::path::PathBuf;
use tauri::State;
use uuid::Uuid;

#[derive(Debug, Deserialize)]
pub struct CreateSessionInput {
    pub participant_id: Option<String>,
    pub assessment_version: String,
    pub task_version: String,
    pub condition_order: String,
    pub random_seed: i64,
    pub critical_stimulus_id: String,
    pub session_sequence: i64,
    pub display_refresh_rate: Option<f64>,
    pub operating_system: Option<String>,
    pub device_information: Option<String>,
    pub keyboard_information: Option<String>,
}

#[tauri::command]
pub fn create_session(state: State<AppState>, input: CreateSessionInput) -> Result<SessionRow, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let session_id = Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();
    conn.execute(
        r#"
        INSERT INTO sessions (
          session_id, participant_id, assessment_version, task_version, condition_order,
          random_seed, critical_stimulus_id, state, technical_valid, completion_status,
          practice_attempts_vigilance, practice_attempts_inhibition, instruction_comprehension_flag,
          display_refresh_rate, operating_system, device_information, keyboard_information,
          session_sequence, created_at, updated_at, completed_at
        ) VALUES (?1,?2,?3,?4,?5,?6,?7,'device_check',1,'incomplete',0,0,0,?8,?9,?10,?11,?12,?13,?13,NULL)
        "#,
        params![
            session_id,
            input.participant_id,
            input.assessment_version,
            input.task_version,
            input.condition_order,
            input.random_seed,
            input.critical_stimulus_id,
            input.display_refresh_rate,
            input.operating_system,
            input.device_information,
            input.keyboard_information,
            input.session_sequence,
            now,
        ],
    )
    .map_err(|e| e.to_string())?;
    load_session_by_id(&conn, &session_id)
}

#[tauri::command]
pub fn update_session_state(
    state: State<AppState>,
    session_id: String,
    new_state: String,
    completion_status: Option<String>,
    technical_valid: Option<bool>,
    practice_attempts_vigilance: Option<i64>,
    practice_attempts_inhibition: Option<i64>,
    instruction_comprehension_flag: Option<bool>,
) -> Result<SessionRow, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let now = Utc::now().to_rfc3339();
    let completed_at = if matches!(new_state.as_str(), "completed" | "invalid" | "aborted") {
        Some(now.clone())
    } else {
        None
    };
    conn.execute(
        r#"
        UPDATE sessions SET
          state = ?1,
          completion_status = COALESCE(?2, completion_status),
          technical_valid = COALESCE(?3, technical_valid),
          practice_attempts_vigilance = COALESCE(?4, practice_attempts_vigilance),
          practice_attempts_inhibition = COALESCE(?5, practice_attempts_inhibition),
          instruction_comprehension_flag = COALESCE(?6, instruction_comprehension_flag),
          updated_at = ?7,
          completed_at = COALESCE(?8, completed_at)
        WHERE session_id = ?9
        "#,
        params![
            new_state,
            completion_status,
            technical_valid.map(|v| v as i64),
            practice_attempts_vigilance,
            practice_attempts_inhibition,
            instruction_comprehension_flag.map(|v| v as i64),
            now,
            completed_at,
            session_id,
        ],
    )
    .map_err(|e| e.to_string())?;
    load_session_by_id(&conn, &session_id)
}

#[derive(Debug, Deserialize)]
pub struct TrialPayload {
    pub trial_id: String,
    pub session_id: String,
    pub condition: String,
    pub block_number: i64,
    pub trial_number: i64,
    pub trial_number_within_block: i64,
    pub is_practice: bool,
    pub stimulus_id: String,
    pub stimulus_shape: String,
    pub stimulus_internal_feature: String,
    pub critical_stimulus: bool,
    pub target_status: bool,
    pub trial_type: String,
    pub planned_onset_time: Option<f64>,
    pub actual_onset_time: Option<f64>,
    pub onset_timing_error: Option<f64>,
    pub stimulus_offset_time: Option<f64>,
    pub interstimulus_interval: i64,
    pub expected_response: bool,
    pub response_made: bool,
    pub response_key: Option<String>,
    pub response_timestamp: Option<f64>,
    pub reaction_time_ms: Option<f64>,
    pub response_classification: Option<String>,
    pub accuracy: Option<bool>,
    pub premature_response: bool,
    pub late_response: bool,
    pub repeated_response: bool,
    pub repeated_response_count: i64,
    pub focus_status: Option<String>,
    pub application_state: Option<String>,
    pub payload_json: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct EventPayload {
    pub event_id: String,
    pub trial_id: Option<String>,
    pub session_id: String,
    pub event_type: String,
    pub timestamp_ms: f64,
    pub payload_json: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct BlockCheckpointInput {
    pub session_id: String,
    pub condition: String,
    pub block_number: i64,
    pub trials: Vec<TrialPayload>,
    pub events: Vec<EventPayload>,
}

#[tauri::command]
pub fn save_block_checkpoint(state: State<AppState>, input: BlockCheckpointInput) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let tx = conn.unchecked_transaction().map_err(|e| e.to_string())?;
    let now = Utc::now().to_rfc3339();
    let block_id = format!("{}-{}-{}", input.session_id, input.condition, input.block_number);
    db::upsert_block(
        &tx,
        &block_id,
        &input.session_id,
        &input.condition,
        input.block_number,
        true,
        &now,
    )
    .map_err(|e| e.to_string())?;

    for t in &input.trials {
        tx.execute(
            r#"
            INSERT INTO trials (
              trial_id, session_id, condition, block_number, trial_number, trial_number_within_block,
              is_practice, stimulus_id, stimulus_shape, stimulus_internal_feature, critical_stimulus,
              target_status, trial_type, planned_onset_time, actual_onset_time, onset_timing_error,
              stimulus_offset_time, interstimulus_interval, expected_response, response_made,
              response_key, response_timestamp, reaction_time_ms, response_classification, accuracy,
              premature_response, late_response, repeated_response, repeated_response_count,
              focus_status, application_state, payload_json
            ) VALUES (
              ?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18,?19,?20,?21,?22,?23,?24,?25,?26,?27,?28,?29,?30,?31,?32
            )
            ON CONFLICT(session_id, condition, trial_number, is_practice) DO UPDATE SET
              response_made=excluded.response_made,
              reaction_time_ms=excluded.reaction_time_ms,
              response_classification=excluded.response_classification,
              payload_json=excluded.payload_json
            "#,
            params![
                t.trial_id,
                t.session_id,
                t.condition,
                t.block_number,
                t.trial_number,
                t.trial_number_within_block,
                t.is_practice as i64,
                t.stimulus_id,
                t.stimulus_shape,
                t.stimulus_internal_feature,
                t.critical_stimulus as i64,
                t.target_status as i64,
                t.trial_type,
                t.planned_onset_time,
                t.actual_onset_time,
                t.onset_timing_error,
                t.stimulus_offset_time,
                t.interstimulus_interval,
                t.expected_response as i64,
                t.response_made as i64,
                t.response_key,
                t.response_timestamp,
                t.reaction_time_ms,
                t.response_classification,
                t.accuracy.map(|v| v as i64),
                t.premature_response as i64,
                t.late_response as i64,
                t.repeated_response as i64,
                t.repeated_response_count,
                t.focus_status,
                t.application_state,
                t.payload_json,
            ],
        )
        .map_err(|e| e.to_string())?;
    }

    for e in &input.events {
        tx.execute(
            r#"
            INSERT INTO trial_events (event_id, trial_id, session_id, event_type, timestamp_ms, payload_json)
            VALUES (?1,?2,?3,?4,?5,?6)
            "#,
            params![
                e.event_id,
                e.trial_id,
                e.session_id,
                e.event_type,
                e.timestamp_ms,
                e.payload_json
            ],
        )
        .map_err(|e| e.to_string())?;
    }

    tx.commit().map_err(|e| e.to_string())?;
    Ok(())
}

#[derive(Debug, Serialize)]
pub struct LoadedSession {
    pub session: SessionRow,
    pub completed_blocks: Vec<(String, i64)>,
    pub trials: Vec<Value>,
}

#[tauri::command]
pub fn load_session(state: State<AppState>, session_id: String) -> Result<LoadedSession, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let session = load_session_by_id(&conn, &session_id)?;
    let mut stmt = conn
        .prepare("SELECT condition, block_number FROM blocks WHERE session_id=?1 AND completed=1")
        .map_err(|e| e.to_string())?;
    let completed_blocks = stmt
        .query_map(params![session_id], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, i64>(1)?))
        })
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .collect();

    let mut trial_stmt = conn
        .prepare("SELECT payload_json FROM trials WHERE session_id=?1 ORDER BY condition, trial_number")
        .map_err(|e| e.to_string())?;
    let trials = trial_stmt
        .query_map(params![session_id], |row| {
            let raw: Option<String> = row.get(0)?;
            Ok(raw)
        })
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .flatten()
        .filter_map(|s| serde_json::from_str(&s).ok())
        .collect();

    Ok(LoadedSession {
        session,
        completed_blocks,
        trials,
    })
}

#[tauri::command]
pub fn list_incomplete_sessions(state: State<AppState>) -> Result<Vec<SessionRow>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT session_id FROM sessions WHERE completion_status='incomplete' ORDER BY created_at DESC",
        )
        .map_err(|e| e.to_string())?;
    let ids: Vec<String> = stmt
        .query_map([], |row| row.get(0))
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .collect();
    ids.into_iter().map(|id| load_session_by_id(&conn, &id)).collect()
}

#[tauri::command]
pub fn get_next_session_sequence(state: State<AppState>) -> Result<i64, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let max: i64 = conn
        .query_row(
            "SELECT COALESCE(MAX(session_sequence), -1) FROM sessions",
            [],
            |row| row.get(0),
        )
        .map_err(|e| e.to_string())?;
    Ok(max + 1)
}

#[tauri::command]
pub fn get_device_information() -> Result<crate::device::DeviceInfo, String> {
    Ok(crate::device::collect_device_info())
}

#[tauri::command]
pub fn export_session_bundle(
    state: State<AppState>,
    session_id: String,
    trial_csv: String,
    block_csv: String,
    session_csv: String,
    json_archive: String,
    data_dictionary: String,
    scoring_audit: Option<String>,
    directory: Option<String>,
) -> Result<String, String> {
    crate::export::write_bundle(
        &state.db_path,
        &session_id,
        directory,
        trial_csv,
        block_csv,
        session_csv,
        json_archive,
        data_dictionary,
        scoring_audit,
    )
}

#[tauri::command]
pub fn save_scores(state: State<AppState>, session_id: String, scores_json: String) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let now = Utc::now().to_rfc3339();
    conn.execute(
        r#"
        INSERT INTO session_scores (session_id, scores_json, scored_at)
        VALUES (?1,?2,?3)
        ON CONFLICT(session_id) DO UPDATE SET scores_json=excluded.scores_json, scored_at=excluded.scored_at
        "#,
        params![session_id, scores_json, now],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[derive(Debug, Serialize)]
pub struct IntegrityResult {
    pub ok: bool,
    pub detail: Option<String>,
    pub trial_count: i64,
    pub completed_blocks: i64,
}

#[tauri::command]
pub fn reconcile_session_integrity(
    state: State<AppState>,
    session_id: String,
) -> Result<IntegrityResult, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let trial_count: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM trials WHERE session_id=?1 AND is_practice=0",
            params![session_id],
            |row| row.get(0),
        )
        .unwrap_or(0);
    let completed_blocks: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM blocks WHERE session_id=?1 AND completed=1",
            params![session_id],
            |row| row.get(0),
        )
        .unwrap_or(0);
    // Detect duplicate scored trial numbers
    let dupes: i64 = conn
        .query_row(
            r#"
            SELECT COUNT(*) FROM (
              SELECT condition, trial_number, COUNT(*) c
              FROM trials
              WHERE session_id=?1 AND is_practice=0
              GROUP BY condition, trial_number
              HAVING c > 1
            )
            "#,
            params![session_id],
            |row| row.get(0),
        )
        .unwrap_or(0);
    if dupes > 0 {
        return Ok(IntegrityResult {
            ok: false,
            detail: Some(format!("duplicate scored trials: {dupes}")),
            trial_count,
            completed_blocks,
        });
    }
    Ok(IntegrityResult {
        ok: true,
        detail: None,
        trial_count,
        completed_blocks,
    })
}

#[tauri::command]
pub fn save_acceptance_run(state: State<AppState>, payload: String) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let now = Utc::now().to_rfc3339();
    let run_id = Uuid::new_v4().to_string();
    conn.execute(
        "INSERT INTO acceptance_runs (run_id, payload_json, created_at) VALUES (?1,?2,?3)",
        params![run_id, payload, now],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[derive(Debug, Serialize)]
pub struct BuildIdentityDto {
    pub git_commit: String,
    pub git_dirty: bool,
    pub on_frozen_tag: bool,
}

#[tauri::command]
pub fn get_build_identity() -> Result<BuildIdentityDto, String> {
    let commit = std::process::Command::new("git")
        .args(["rev-parse", "HEAD"])
        .output()
        .ok()
        .and_then(|o| {
            if o.status.success() {
                Some(String::from_utf8_lossy(&o.stdout).trim().to_string())
            } else {
                None
            }
        })
        .unwrap_or_else(|| "unknown".to_string());
    let dirty = std::process::Command::new("git")
        .args(["status", "--porcelain"])
        .output()
        .ok()
        .map(|o| !String::from_utf8_lossy(&o.stdout).trim().is_empty())
        .unwrap_or(true);
    let on_frozen_tag = std::process::Command::new("git")
        .args(["describe", "--exact-match", "--tags", "HEAD"])
        .output()
        .ok()
        .map(|o| {
            o.status.success()
                && String::from_utf8_lossy(&o.stdout).trim() == "dcait-v0.1-validation"
        })
        .unwrap_or(false);
    Ok(BuildIdentityDto {
        git_commit: commit.clone(),
        git_dirty: dirty || commit == "unknown",
        on_frozen_tag,
    })
}

#[tauri::command]
pub fn save_manual_acceptance_state(state: State<AppState>, payload: String) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let now = Utc::now().to_rfc3339();
    conn.execute(
        r#"
        INSERT INTO manual_acceptance_state (id, payload_json, updated_at)
        VALUES (1, ?1, ?2)
        ON CONFLICT(id) DO UPDATE SET payload_json=excluded.payload_json, updated_at=excluded.updated_at
        "#,
        params![payload, now],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn load_manual_acceptance_state(state: State<AppState>) -> Result<Option<Value>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let raw: Result<String, rusqlite::Error> = conn.query_row(
        "SELECT payload_json FROM manual_acceptance_state WHERE id=1",
        [],
        |row| row.get(0),
    );
    match raw {
        Ok(s) => Ok(serde_json::from_str(&s).ok()),
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
pub fn export_manual_reports(
    state: State<AppState>,
    json: String,
    markdown: String,
) -> Result<String, String> {
    let out_dir = state
        .db_path
        .parent()
        .map(|p| p.join("exports").join("manual-acceptance"))
        .unwrap_or_else(|| PathBuf::from("exports/manual-acceptance"));
    std::fs::create_dir_all(&out_dir).map_err(|e| e.to_string())?;
    std::fs::write(out_dir.join("manual-acceptance-bundle.json"), json).map_err(|e| e.to_string())?;
    std::fs::write(out_dir.join("manual-acceptance-report.md"), markdown).map_err(|e| e.to_string())?;
    Ok(out_dir.to_string_lossy().to_string())
}

fn load_session_by_id(conn: &rusqlite::Connection, session_id: &str) -> Result<SessionRow, String> {
    conn.query_row(
        r#"
        SELECT session_id, participant_id, assessment_version, task_version, condition_order,
               random_seed, critical_stimulus_id, state, technical_valid, completion_status,
               practice_attempts_vigilance, practice_attempts_inhibition, instruction_comprehension_flag,
               display_refresh_rate, operating_system, device_information, keyboard_information,
               session_sequence, created_at, updated_at, completed_at
        FROM sessions WHERE session_id=?1
        "#,
        params![session_id],
        |row| {
            Ok(SessionRow {
                session_id: row.get(0)?,
                participant_id: row.get(1)?,
                assessment_version: row.get(2)?,
                task_version: row.get(3)?,
                condition_order: row.get(4)?,
                random_seed: row.get(5)?,
                critical_stimulus_id: row.get(6)?,
                state: row.get(7)?,
                technical_valid: row.get(8)?,
                completion_status: row.get(9)?,
                practice_attempts_vigilance: row.get(10)?,
                practice_attempts_inhibition: row.get(11)?,
                instruction_comprehension_flag: row.get(12)?,
                display_refresh_rate: row.get(13)?,
                operating_system: row.get(14)?,
                device_information: row.get(15)?,
                keyboard_information: row.get(16)?,
                session_sequence: row.get(17)?,
                created_at: row.get(18)?,
                updated_at: row.get(19)?,
                completed_at: row.get(20)?,
            })
        },
    )
    .map_err(|e| e.to_string())
}
