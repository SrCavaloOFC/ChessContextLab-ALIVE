//! Guarded offline speech clips. Text is derived from evidence; cache paths are opaque.
use super::*;
use sha2::{Digest, Sha256};
use std::{
    path::{Path, PathBuf},
    sync::atomic::{AtomicBool, Ordering},
};
static BUSY: AtomicBool = AtomicBool::new(false);
struct Lease;
impl Drop for Lease {
    fn drop(&mut self) {
        BUSY.store(false, Ordering::Release);
    }
}
pub fn pronounce(san: &str, english: bool) -> String {
    let raw = san.trim().trim_end_matches(['!', '?']);
    let ending = if raw.ends_with('#') {
        if english {
            ", checkmate"
        } else {
            ", xeque-mate"
        }
    } else if raw.ends_with('+') {
        if english {
            ", check"
        } else {
            ", dando xeque"
        }
    } else {
        ""
    };
    let s = raw.trim_end_matches(['#', '+']);
    if s == "O-O-O" {
        return format!(
            "{}{ending}",
            if english {
                "Queenside castling"
            } else {
                "Roque grande"
            }
        );
    }
    if s == "O-O" {
        return format!(
            "{}{ending}",
            if english {
                "Kingside castling"
            } else {
                "Roque pequeno"
            }
        );
    }
    let name = |p: char| match (p, english) {
        ('K', false) => "rei",
        ('Q', false) => "dama",
        ('R', false) => "torre",
        ('B', false) => "bispo",
        ('N', false) => "cavalo",
        ('K', true) => "king",
        ('Q', true) => "queen",
        ('R', true) => "rook",
        ('B', true) => "bishop",
        ('N', true) => "knight",
        (_, true) => "pawn",
        _ => "peão",
    };
    let (base, promote) = s
        .split_once('=')
        .map(|(b, p)| (b, p.chars().next()))
        .unwrap_or((s, None));
    if !base.is_ascii() || base.len() < 2 {
        return san.to_owned();
    }
    let dest = &base[base.len() - 2..];
    if dest.parse::<shakmaty::Square>().is_err() {
        return san.to_owned();
    }
    let role = base
        .chars()
        .next()
        .filter(|p| "KQRBN".contains(*p))
        .unwrap_or('P');
    let prefix = &base[usize::from(role != 'P')..base.len() - 2];
    let source = prefix.trim_end_matches('x');
    let mut text = name(role).to_owned();
    if !source.is_empty() {
        text.push_str(if english { " from " } else { " de " });
        text.push_str(source);
    }
    text.push_str(if prefix.ends_with('x') {
        if english {
            " captures on "
        } else {
            " captura em "
        }
    } else if english {
        " to "
    } else {
        " para "
    });
    text.push_str(dest);
    if let Some(p) = promote {
        text.push_str(if english {
            " and promotes to "
        } else {
            " e promove a "
        });
        text.push_str(name(p));
    }
    text.push_str(ending);
    text
}
fn valid_key(key: &str) -> bool {
    key.len() == 64 && key.bytes().all(|b| b.is_ascii_hexdigit())
}
fn permit(a: &Alive, source: &Value) -> Result<()> {
    if let Some(g) = a.active_game()? {
        if g["mode"] == "education" && source["kind"] == "education" && source["game"] == g["id"] {
            return Ok(());
        }
    }
    a.no_game()
}
fn paths(root: &Path, key: &str) -> Result<(PathBuf, PathBuf)> {
    if !valid_key(key) {
        return Err("Clipe de voz inválido.".into());
    }
    Ok((
        root.join(format!("{key}.wav")),
        root.join(format!("{key}.json")),
    ))
}
pub fn file(a: &Alive, key: &str) -> Result<PathBuf> {
    let (wave, metadata) = paths(&a.root.join("speech-cache"), key)?;
    let info = decode(&std::fs::read_to_string(metadata).map_err(error)?)?;
    permit(a, &info["source"])?;
    if !wave.is_file() {
        return Err("Clipe ausente. Prepare novamente a narração.".into());
    }
    Ok(wave)
}
fn prune(root: &Path, keep: &str) {
    let Ok(items) = std::fs::read_dir(root) else {
        return;
    };
    let mut waves = items
        .flatten()
        .filter_map(|entry| {
            let p = entry.path();
            let key = p.file_stem()?.to_str()?.to_owned();
            if p.extension()?.to_str()? != "wav" || !valid_key(&key) {
                return None;
            }
            let m = entry.metadata().ok()?;
            Some((m.modified().ok()?, m.len(), key, p))
        })
        .collect::<Vec<_>>();
    let mut total = waves.iter().map(|w| w.1).sum::<u64>();
    let mut count = waves.len();
    waves.sort_by_key(|w| w.0);
    for (_, size, key, path) in waves {
        if count <= 128 && total <= 200 * 1024 * 1024 {
            break;
        }
        if key == keep {
            continue;
        }
        if std::fs::remove_file(&path).is_ok() {
            let _ = std::fs::remove_file(root.join(format!("{key}.json")));
            count -= 1;
            total = total.saturating_sub(size);
        }
    }
}
pub fn request(state: &State, d: &Value) -> Result<Value> {
    if d["cmd"] == "speechVoices" {
        let (voices, unavailable) = super::native_speech::inventory()?;
        return Ok(
            json!({"voices":voices,"unavailable":unavailable,"engine":"Windows SAPI","offline":true}),
        );
    }
    let voices = super::native_speech::voices()?;
    let requested = d["voice"]
        .as_str()
        .unwrap_or("")
        .strip_prefix("sapi:")
        .unwrap_or(d["voice"].as_str().unwrap_or(""));
    let voice = if requested.is_empty() {
        voices
            .iter()
            .find(|v| v.language == "pt-BR")
            .or(voices.first())
    } else {
        voices.iter().find(|v| v.id == requested)
    }
    .ok_or("Escolha uma voz nativa instalada no Windows.")?;
    let rate = d["rate"].as_f64().unwrap_or(1.);
    if !rate.is_finite() || !(0.6..=1.5).contains(&rate) {
        return Err("Velocidade de voz inválida.".into());
    }
    let (root, text, source) = {
        let a = state.lock().map_err(error)?;
        let source = if d["cmd"] == "speechPreview" {
            json!({"kind":if d["education"]==true{"education"}else{"preview"},"game":d["id"]})
        } else {
            json!({"kind":"review","game":d["id"],"ply":d["ply"],"mode":d["mode"],"line":d["line"],"step":d["step"]})
        };
        permit(&a, &source)?;
        let text = if d["cmd"] == "speechPreview" {
            limit_text(&d["text"], 2000)
        } else {
            let game = a.get_game(string(d, "id"))?;
            if !flag(&game, "finished") {
                return Err("Encerre a partida antes de narrar sua revisão.".into());
            }
            let e = super::mind::entry(&a, &game, integer(d, "ply", 0) as usize)?;
            let c = if d["coach"] == "auto" {
                super::mind_coaches::automatic(&e, &super::mind::catalogue(&a)?)
            } else {
                super::mind::coach(&a, d["coach"].as_str().unwrap_or("helena"))?
            };
            let explanation =
                super::mind_coaches::explain(&e, &c, d["level"].as_str().unwrap_or("intermediate"));
            match d["mode"].as_str().unwrap_or("comment") {
                "question" => explanation["question"]
                    .as_str()
                    .unwrap_or("Observe a posição. Quais são os xeques, capturas e ameaças?")
                    .to_owned(),
                "move" => {
                    let line = list(&e["before"]["lines"])
                        .get(integer(d, "line", 0).max(0) as usize)
                        .ok_or("Variante ausente.")?;
                    let step = integer(d, "step", 0);
                    if step < 1 {
                        return Err("Escolha um lance da variante.".into());
                    }
                    let san = list(&line["san"])
                        .get(step as usize - 1)
                        .and_then(Value::as_str)
                        .ok_or("Lance ausente.")?;
                    pronounce(san, voice.language.starts_with("en"))
                }
                "comment" => format!(
                    "{}. {}",
                    pronounce(string(&e, "san"), voice.language.starts_with("en")),
                    string(&explanation, "text")
                ),
                _ => return Err("Modo de narração desconhecido.".into()),
            }
        };
        if text.trim().is_empty() {
            return Err("Não há texto para narrar.".into());
        }
        (a.root.join("speech-cache"), text, source)
    };
    std::fs::create_dir_all(&root).map_err(error)?;
    let key = format!(
        "{:x}",
        Sha256::digest(
            json!({"format":2,"text":text,"voice":voice.id,"rate":rate,"source":source})
                .to_string()
                .as_bytes()
        )
    );
    let (wave, metadata) = paths(&root, &key)?;
    if wave.is_file() && metadata.is_file() {
        let mut info = decode(&std::fs::read_to_string(&metadata).map_err(error)?)?;
        permit(&*state.lock().map_err(error)?, &source)?;
        info["cached"] = json!(true);
        return Ok(info);
    }
    if BUSY
        .compare_exchange(false, true, Ordering::AcqRel, Ordering::Relaxed)
        .is_err()
    {
        return Err("Uma narração está sendo preparada. Aguarde e tente novamente.".into());
    }
    let _lease = Lease;
    let cancel = AtomicBool::new(false);
    let _cpu = ccl_core::budget::CpuLease::acquire(1, 1, &cancel)?;
    let temp = root.join(format!("{key}-{}.wav", id()));
    let generated = super::native_speech::synthesize(&text, &voice.id, rate, &temp);
    let mut info = match generated {
        Ok(info) => info,
        Err(error) => {
            let _ = std::fs::remove_file(&temp);
            return Err(error);
        }
    };
    if let Err(error) = permit(&*state.lock().map_err(error)?, &source) {
        let _ = std::fs::remove_file(&temp);
        return Err(error);
    }
    info["key"] = json!(key);
    info["source"] = source;
    info["audio_url"] = json!(format!("/api/speech?clip={key}"));
    info["cached"] = json!(false);
    std::fs::rename(&temp, &wave).map_err(error)?;
    std::fs::write(&metadata, serde_json::to_vec(&info).map_err(error)?).map_err(error)?;
    prune(&root, &key);
    Ok(info)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn speech_notation_covers_legal_special_moves_without_dropping_check() {
        for (san, expected) in [
            ("Nf3", "cavalo para f3"),
            ("Nbd2", "cavalo de b para d2"),
            ("Bxc6+", "bispo captura em c6, dando xeque"),
            ("exd6", "peão de e captura em d6"),
            ("O-O-O+", "Roque grande, dando xeque"),
            ("e8=Q#", "peão para e8 e promove a dama, xeque-mate"),
        ] {
            assert_eq!(pronounce(san, false), expected);
        }
        assert_eq!(pronounce("Nf3", true), "knight to f3");
        assert_eq!(pronounce("invalid", false), "invalid");
    }
    #[test]
    fn speech_cache_paths_accept_only_full_hex_keys() {
        assert!(valid_key(&"a".repeat(64)));
        for key in [
            "../other",
            "C:/voice.wav",
            "abc",
            "../../../../",
            &"z".repeat(64),
        ] {
            assert!(!valid_key(key));
        }
    }
}
