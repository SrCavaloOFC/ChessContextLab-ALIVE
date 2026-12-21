pub use super::mind_pedagogy::{automatic, explain};
use super::*;
pub fn catalogue() -> Value {
    serde_json::from_str(include_str!("mind_coaches.json")).expect("coach catalogue")
}
