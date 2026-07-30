use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::Mutex;

mod commands;
mod db;
mod device;
mod export;

pub struct AppState {
    pub db_path: PathBuf,
    pub conn: Mutex<rusqlite::Connection>,
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let db_path = db::default_db_path();
    let conn = db::open_and_migrate(&db_path).expect("failed to open database");

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(AppState {
            db_path,
            conn: Mutex::new(conn),
        })
        .invoke_handler(tauri::generate_handler![
            commands::create_session,
            commands::update_session_state,
            commands::save_block_checkpoint,
            commands::load_session,
            commands::list_incomplete_sessions,
            commands::get_next_session_sequence,
            commands::get_device_information,
            commands::export_session_bundle,
            commands::save_scores,
            commands::reconcile_session_integrity,
            commands::save_acceptance_run,
            commands::get_build_identity,
            commands::save_manual_acceptance_state,
            commands::load_manual_acceptance_state,
            commands::export_manual_reports,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct SessionRow {
    pub session_id: String,
    pub participant_id: Option<String>,
    pub assessment_version: String,
    pub task_version: String,
    pub condition_order: String,
    pub random_seed: i64,
    pub critical_stimulus_id: String,
    pub state: String,
    pub technical_valid: i64,
    pub completion_status: String,
    pub practice_attempts_vigilance: i64,
    pub practice_attempts_inhibition: i64,
    pub instruction_comprehension_flag: i64,
    pub display_refresh_rate: Option<f64>,
    pub operating_system: Option<String>,
    pub device_information: Option<String>,
    pub keyboard_information: Option<String>,
    pub session_sequence: i64,
    pub created_at: String,
    pub updated_at: String,
    pub completed_at: Option<String>,
}
