//! Read-time compatibility for the three supplied packs and nine game effects.
use super::*;

fn pack(v: &Value) -> Value {
    json!(match v.as_str() { Some("metal")=>"metal",Some("marble")=>"marble",Some("silent")=>"silent",_=>"standard" })
}
pub fn normalize(prefs: &mut Value) {
    if !prefs.is_object() { return; }
    prefs["pack"]=pack(&prefs["pack"]);
    prefs["tableAmbience"]=json!("none");
    if integer(prefs,"audioVersion",0)<2 {
        prefs["flowReviewSound"]=json!(true);
        prefs["audioVersion"]=json!(2);
    }
    if let Some(items)=prefs["tableCombinations"].as_array_mut() {
        for item in items {
            if let Some(c)=item["components"].as_object_mut() {
                if let Some(v)=c.get_mut("pack") { *v=pack(v); }
                if let Some(v)=c.get_mut("tableAmbience") { *v=json!("none"); }
            }
        }
    }
}
#[cfg(test)] mod tests {
    use super::*;
    #[test] fn old_audio_choices_migrate_without_losing_other_preferences() {
        let mut p=json!({"pack":"wood","volume":37,"mute":true,"flowReviewSound":false,"name":"Jogador","tableCombinations":[{"id":"saved","components":{"pack":"classic","pieces":"entalhe","tableAmbience":"soft"}}]});
        normalize(&mut p);
        assert_eq!(p["pack"],"standard");assert_eq!(p["volume"],37);assert_eq!(p["mute"],true);assert_eq!(p["name"],"Jogador");
        assert_eq!(p["flowReviewSound"],true);assert_eq!(p["tableCombinations"][0]["components"]["pack"],"standard");assert_eq!(p["tableCombinations"][0]["components"]["pieces"],"entalhe");
        p["flowReviewSound"]=json!(false);normalize(&mut p);assert_eq!(p["flowReviewSound"],false);
    }
}
