use super::*;
use shakmaty::{Chess, Position};
use shakmaty_syzygy::{Syzygy, Tablebase, Wdl};
use std::{fs::File, io::Read, path::Path};

pub fn locate(value: &str) -> Result<(String, usize)> {
    if value.is_empty() {
        return Ok((String::new(), 0));
    }
    if value.starts_with("//")
        || value.starts_with("\\\\")
        || value.contains(['\n', '\r', '\0', ';'])
    {
        return Err("Informe uma pasta local válida de tabelas Syzygy.".into());
    }
    let folder = Path::new(value);
    if !folder.is_absolute() || !folder.is_dir() {
        return Err("Pasta Syzygy não encontrada.".into());
    }
    let (_, count) = load(folder)?;
    if count == 0 {
        return Err("Nenhuma tabela .rtbw ou .rtbz nesta pasta.".into());
    }
    Ok((
        folder
            .canonicalize()
            .map_err(error)?
            .to_string_lossy()
            .trim_start_matches("\\\\?\\")
            .to_owned(),
        count,
    ))
}

pub(super) fn load(folder: &Path) -> Result<(Tablebase<Chess>, usize)> {
    let mut tables = Tablebase::new();
    let mut count = 0;
    for entry in std::fs::read_dir(folder).map_err(error)? {
        let path = entry.map_err(error)?.path();
        let Some(extension) = path.extension().and_then(|ext| ext.to_str()) else {
            continue;
        };
        let kind = match extension.to_ascii_lowercase().as_str() {
            "rtbw" => Chess::TBW,
            "rtbz" => Chess::TBZ,
            _ => continue,
        };
        if !path.is_file() {
            continue;
        }
        // The Windows filesystem usually resolves the lowercase extension even
        // when the downloaded file has an uppercase extension.
        let table = path.with_extension(kind.ext);
        let invalid = |reason: &dyn std::fmt::Display| {
            format!("Tabela Syzygy inválida {}: {reason}", path.display())
        };
        tables.add_file(&table).map_err(|e| invalid(&e))?;
        let mut header = [0; 4];
        File::open(&table)
            .and_then(|mut file| file.read_exact(&mut header))
            .map_err(|e| invalid(&e))?;
        if header != kind.magic {
            return Err(invalid(&"cabeçalho incorreto"));
        }
        count += 1;
    }
    Ok((tables, count))
}

pub fn engine_path(value: &str) -> String {
    locate(value).map(|(path, _)| path).unwrap_or_default()
}

pub fn probe(p: &Chess, path: &str) -> Option<String> {
    if path.is_empty() || p.board().occupied().count() > 7 {
        return None;
    }
    if p.to_setup(shakmaty::EnPassantMode::Legal)
        .castling_rights
        .any()
    {
        return Some("A posição tem direitos de roque. Sem consulta exata.".into());
    }
    if p.is_game_over() {
        return Some("Fim da partida pelas regras.".into());
    }
    let missing = || Some("Syzygy sem cobertura utilizável para esta posição.".into());
    let Ok((tb, _)) = load(Path::new(path)) else {
        return missing();
    };
    let wdl = match tb.probe_wdl_after_zeroing(p) {
        Ok(v) => v,
        Err(_) => return missing(),
    };
    let value = match wdl {
        Wdl::Loss => "derrota",
        Wdl::BlessedLoss => "derrota evitável pela regra dos 50 lances",
        Wdl::Draw => "empate",
        Wdl::CursedWin => "vitória anulada pela regra dos 50 lances",
        Wdl::Win => "vitória",
    };
    let mut message = format!(
        "Syzygy · {} jogam · WDL exato com contador zerado · {value}.",
        if p.turn().is_white() {
            "brancas"
        } else {
            "negras"
        }
    );
    if let Ok(dtz) = tb.probe_dtz(p) {
        message.push_str(&format!(" DTZ {:+}.", dtz.ignore_rounding().0));
    }
    if p.halfmoves() != 0 && wdl != Wdl::Draw {
        message.push_str(&format!(" Contador atual de {} meios-lances. Verifique a regra dos 50 lances antes de concluir o resultado.",p.halfmoves()));
    }
    Some(message)
}
