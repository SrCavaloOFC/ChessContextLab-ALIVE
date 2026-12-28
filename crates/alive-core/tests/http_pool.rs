// Test the exact source used by the vendored HTTP dependency without adding
// the dependency's unrelated upstream development dependencies to the app.
#[path = "../../../vendor/tiny_http/src/util/task_pool.rs"]
mod task_pool;
