use super::*;
use shakmaty::{Chess, Position};

pub fn preferences(v: &Value) -> Result<Value> {
    if !v.is_object() { return Err("Preferências FLOW inválidas.".into()); }
    let rhythm=v["rhythm"].as_str().unwrap_or("natural");
    if !["instant","competitive","natural","human","custom"].contains(&rhythm) { return Err("Ritmo FLOW inválido.".into()); }
    let min=integer(v,"min_ms",1000);let max=integer(v,"max_ms",2000);
    let variation=v["variation"].as_f64().unwrap_or(0.5);
    if !(0..=10000).contains(&min)||!(min..=10000).contains(&max)||!(0.0..=1.0).contains(&variation) { return Err("Intervalo de ritmo FLOW inválido (0–10000 ms).".into()); }
    let rhythm=if matches!(rhythm,"instant"|"competitive"){"natural"}else{rhythm};
    Ok(json!({"rhythm":rhythm,"min_ms":min.max(1000),"max_ms":max.max(1000),"variation":variation}))
}

// The opponent waits even with a known reply and in timed games. The backend
// clock keeps running on the opponent's turn; human input is never delayed.
pub fn wait_ms(prefs: &Value, game: &Value, position: &Chess) -> u64 {
    if flag(game,"local") { return 0; }
    let v=preferences(&prefs["flow"]).unwrap_or_else(|_|json!({"rhythm":"natural"}));
    let (lo,hi)=match string(&v,"rhythm") {
        "human"=>(1500,2000),
        "custom"=>(integer(&v,"min_ms",1000) as u64,integer(&v,"max_ms",2000) as u64),_=>(1000,2000),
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
        assert_eq!(wait_ms(&prefs,&json!({"clock":{"base":60}}),&p),1000);
        assert_eq!(wait_ms(&prefs,&json!({"clock":null}),&p),1000);
        assert_eq!(wait_ms(&prefs,&json!({"local":true}),&p),0);
        for legacy in [json!({}),json!({"flow":{"rhythm":"instant"}}),json!({"flow":{"rhythm":"competitive"}})] {
            for _ in 0..50 { assert!((1000..=2000).contains(&wait_ms(&legacy,&json!({}),&p))); }
        }
    }
}
