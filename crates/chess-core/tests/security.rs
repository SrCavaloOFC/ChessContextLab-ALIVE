use ccl_core::store::Store;
use rusqlite::Connection;
#[test]
fn legacy_identifiers_cannot_escape_export_directory() {
    let source = tempfile::tempdir().unwrap();
    let target = tempfile::tempdir().unwrap();
    let p = source.path().join("legacy.sqlite3");
    {
        let db = Connection::open(&p).unwrap();
        db.execute_batch(
            "CREATE TABLE sessions(id TEXT,finished INTEGER,body TEXT);PRAGMA user_version=5",
        )
        .unwrap();
        db.execute(
            "INSERT INTO sessions VALUES(?,1,?)",
            rusqlite::params![
                "../escape",
                serde_json::json!({"source":{},"history":[{"uci":"e2e4"}],"result":"*"})
                    .to_string()
            ],
        )
        .unwrap();
    }
    let original = std::fs::read(&p).unwrap();
    let mut store = Store::open(target.path()).unwrap();
    assert!(store.import_legacy(&p).is_err());
    assert!(store.history().unwrap().is_empty());
    assert_eq!(std::fs::read(&p).unwrap(), original)
}
