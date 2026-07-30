use std::fs;
use std::path::{Path, PathBuf};

pub fn write_bundle(
    db_path: &Path,
    session_id: &str,
    directory: Option<String>,
    trial_csv: String,
    block_csv: String,
    session_csv: String,
    json_archive: String,
    data_dictionary: String,
    scoring_audit: Option<String>,
) -> Result<String, String> {
    let out_dir = if let Some(dir) = directory {
        PathBuf::from(dir)
    } else {
        db_path
            .parent()
            .unwrap_or_else(|| Path::new("."))
            .join("exports")
            .join(session_id)
    };
    fs::create_dir_all(&out_dir).map_err(|e| e.to_string())?;
    fs::write(out_dir.join("trials.csv"), trial_csv).map_err(|e| e.to_string())?;
    fs::write(out_dir.join("blocks.csv"), block_csv).map_err(|e| e.to_string())?;
    fs::write(out_dir.join("session.csv"), session_csv).map_err(|e| e.to_string())?;
    fs::write(out_dir.join("archive.json"), json_archive).map_err(|e| e.to_string())?;
    fs::write(out_dir.join("data-dictionary.md"), data_dictionary).map_err(|e| e.to_string())?;
    if let Some(audit) = scoring_audit {
        if !audit.is_empty() {
            fs::write(out_dir.join("scoring-audit.json"), audit).map_err(|e| e.to_string())?;
        }
    }
    Ok(out_dir.to_string_lossy().to_string())
}
