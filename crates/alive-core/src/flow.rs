use super::*;
use shakmaty::{Chess, Position};

pub fn preferences(v: &Value) -> Result<Value> {
    if !v.is_object() { return Err("Preferências FLOW inválidas.".into()); }
    let rhythm=v["rhythm"].as_str().unwrap_or("instant");
    if !["instant","competitive","natural","human","custom"].contains(&rhythm) { return Err("Ritmo FLOW inválido.".into()); }
    let min=integer(v,"min_ms",200);let max=integer(v,"max_ms",1000);
    let variation=v["variation"].as_f64().unwrap_or(0.5);
    if !(0..=10000).contains(&min)||!(min..=10000).contains(&max)||!(0.0..=1.0).contains(&variation) { return Err("Intervalo de ritmo FLOW inválido (0–10000 ms).".into()); }
    Ok(json!({"rhythm":rhythm,"min_ms":min,"max_ms":max,"variation":variation}))
}

// Aesthetic waits never run a chess clock. Timed games retain continuous
// backend clocks and immediate move presentation, with an explicit UI policy.
pub fn wait_ms(prefs: &Value, game: &Value, position: &Chess) -> u64 {
    if game["clock"].is_object() || flag(game,"local") { return 0; }
    let v=preferences(&prefs["flow"]).unwrap_or_else(|_|json!({"rhythm":"instant"}));
    let (lo,hi)=match string(&v,"rhythm") {
        "competitive"=>(65,130),"natural"=>(240,650),"human"=>(120,1400),
        "custom"=>(integer(&v,"min_ms",200) as u64,integer(&v,"max_ms",1000) as u64),_=>return 0,
    };
    let complexity=(position.legal_moves().len() as f64/50.).clamp(0.,1.);
    let variation=v["variation"].as_f64().unwrap_or(0.5);
    let fraction=(complexity*(1.-variation)+(random(10001) as f64/10000.)*variation).clamp(0.,1.);
    lo+((hi-lo) as f64*fraction) as u64
}

#[cfg(test)] mod tests {
    use super::*;
    #[test] fn rhythm_validation_and_timed_clock_policy() {
        assert!(preferences(&json!({"rhythm":"custom","min_ms":900,"max_ms":100})).is_err());
        assert!(preferences(&json!({"rhythm":"imaginary"})).is_err());
        let prefs=json!({"flow":{"rhythm":"custom","min_ms":300,"max_ms":300,"variation":0}});
        let p=Chess::default();
        assert_eq!(wait_ms(&prefs,&json!({"clock":{"base":60}}),&p),0);
        assert_eq!(wait_ms(&prefs,&json!({"clock":null}),&p),300);
        assert_eq!(wait_ms(&json!({}),&json!({}),&p),0);
    }
}
