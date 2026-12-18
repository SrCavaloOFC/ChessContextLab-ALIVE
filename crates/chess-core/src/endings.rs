use crate::game::Result;
use serde_json::{json, Value};

const ENDINGS: [(&str, &str, &str); 16] = [
    (
        "Escada final",
        "Dama e rei contra rei",
        "8/8/8/3k4/8/3K4/2Q5/8 w - - 0 1",
    ),
    (
        "Corte de torre",
        "Torre e rei contra rei",
        "8/8/3k4/8/3K4/8/8/R7 w - - 0 1",
    ),
    (
        "Oposição",
        "Rei e peão central",
        "8/4k3/8/4K3/4P3/8/8/8 w - - 0 1",
    ),
    (
        "Dois bispos",
        "Controle das diagonais",
        "8/8/3k4/8/3K4/8/3BB3/8 w - - 0 1",
    ),
    (
        "Ponte",
        "Torre e peão na sétima",
        "1K6/1P2k3/8/8/8/8/r7/3R4 w - - 0 1",
    ),
    (
        "Casas da cor certa",
        "Bispo e cavalo",
        "8/8/3k4/8/3K4/3BN3/8/8 w - - 0 1",
    ),
    (
        "Corrida de peões",
        "Calcule se a dama chega com xeque",
        "8/2P5/5k2/8/8/1K6/6p1/8 w - - 0 1",
    ),
    (
        "Peão da margem",
        "Compare o canto de promoção com o alcance do rei",
        "7k/8/6KP/8/8/8/8/8 w - - 0 1",
    ),
    (
        "Dois peões ligados",
        "Escolha qual peão avançar sem perder a proteção",
        "8/6k1/8/2PP4/2K5/8/8/8 w - - 0 1",
    ),
    (
        "Corte pela lateral",
        "Use a torre para separar o rei dos peões",
        "4r3/7k/8/2P5/2K5/8/8/R7 w - - 0 1",
    ),
    (
        "Xeques de dama",
        "Proteja o rei antes de avançar o peão",
        "7k/8/7q/3P4/3K4/8/8/Q7 w - - 0 1",
    ),
    (
        "Bispos opostos",
        "Avalie o bloqueio das casas de promoção",
        "2b5/6k1/8/2P5/2K5/8/8/2B5 w - - 0 1",
    ),
    (
        "O salto do cavalo",
        "Compare saltos com avanço do peão",
        "6n1/7k/8/3P4/2K5/8/8/2N5 w - - 0 1",
    ),
    (
        "Bispo contra cavalo",
        "Defenda o peão e restrinja o cavalo",
        "7k/6n1/8/3P4/3K4/8/8/2B5 w - - 0 1",
    ),
    (
        "Apoio do rei",
        "Abra caminho para o peão passado",
        "8/4k3/8/2KP4/8/8/8/8 w - - 0 1",
    ),
    (
        "Torre atrás do peão",
        "Compare xeques e apoio à promoção",
        "1r6/6k1/8/4P3/4K3/8/8/4R3 w - - 0 1",
    ),
];

pub fn catalog() -> Value {
    json!(ENDINGS
        .iter()
        .enumerate()
        .map(|(id, (name, description, _))| json!({"id":id,"name":name,"description":description}))
        .collect::<Vec<_>>())
}

pub fn fen(id: usize) -> Result<&'static str> {
    ENDINGS
        .get(id)
        .map(|entry| entry.2)
        .ok_or("Final indisponível".into())
}

#[cfg(test)]
mod tests {
    #[test]
    fn all_endings_have_legal_starting_positions() {
        for (name, _, fen) in super::ENDINGS {
            let game = crate::game::Game::new("ending", "white", 20, Some(fen), false)
                .unwrap_or_else(|error| panic!("{name}: {error}"));
            assert!(!game.finished, "{name}");
        }
    }
}
