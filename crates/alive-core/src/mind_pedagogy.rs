//! Teaching strategies consume evidence without changing it or the objective evaluation.
use super::*;

pub fn automatic(e: &Value, coaches: &Value) -> Value {
    let has = |tags: &[&str]| {
        list(&e["facts"])
            .iter()
            .any(|f| tags.contains(&string(f, "concept")))
    };
    let id = if has(&["prophylaxis"]) || (has(&["mate_threat", "trapped_piece"])
        && ["mistake", "blunder"].contains(&string(&e["classification"], "key")))
    {
        "akira"
    } else if has(&[
        "double_attack",
        "deflection",
        "attraction",
        "overload",
        "back_rank_mate",
    ]) {
        "elena"
    } else if e["phase"] == "Final" {
        "leonard"
    } else if has(&["opening_theory"]) {
        "elias"
    } else if has(&["isolated_pawn", "backward_pawn", "outpost", "space", "weak_square", "favorable_trade", "simplification"]) {
        "viktor"
    } else if has(&["development", "castling"]) {
        "sofia"
    } else if e["classification"]["depth"].as_i64().unwrap_or(0) >= 18 {
        "nexus"
    } else {
        "helena"
    };
    list(coaches)
        .iter()
        .find(|c| c["id"] == id)
        .cloned()
        .unwrap_or_else(|| super::mind_coaches::catalogue()[0].clone())
}
fn method(c: &Value) -> &str {
    c["method"]
        .as_str()
        .or(c["base"].as_str())
        .unwrap_or_else(|| string(c, "id"))
}
fn principle(concept: &str) -> &'static str {
    match concept {
        "development"=>"Como princípio, desenvolver peças melhora a participação; a posição concreta continua tendo prioridade.",
        "center"=>"Como princípio, observar o centro ajuda a comparar o alcance das peças; não é uma regra de vitória.",
        "castling"=>"Como princípio, coordenar o rei com as torres merece atenção, mas o roque não garante segurança.",
        "passed_pawn"=>"Como princípio, um peão passado exige observar bloqueio, apoio e atividade dos reis.",
        "pin"|"relative_pin"=>"Como princípio, examine o que está atrás de uma peça antes de movê-la.",
        "overload"|"remove_defender"=>"Como princípio, uma defensora pode cumprir mais de uma tarefa; confira o que deixa de apoiar.",
        _=>"Use o princípio como hipótese de investigação e confira-o com os fatos e a variante legal.",
    }
}
fn prompt(e: &Value, style: &str) -> Value {
    let position = &e["position_after"];
    let question = |text: &str, answer: Value, options: Value| json!({"kind":"choice","text":text,"answer":answer,"options":options,"source":"position_evidence"});
    match style {
        "akira" | "adrian" | "marcus" if position["check"].is_boolean() => question(
            "O último lance deixou o adversário em xeque?",
            position["check"].clone(),
            json!([true, false]),
        ),
        "viktor" | "elias" if e["phase"].is_string() => question(
            "Qual fase foi identificada pelo critério documentado de material e desenvolvimento?",
            e["phase"].clone(),
            json!(["Abertura", "Meio-jogo", "Final"]),
        ),
        "leonard" if position["pieces"].is_object() => {
            let n = position["pieces"]
                .as_object()
                .unwrap()
                .values()
                .filter(|p| matches!(string(p, "piece"), "P" | "p"))
                .count();
            json!({"kind":"number","text":"Quantos peões restam na posição?","answer":n,"source":"board_inventory"})
        }
        "nexus" => question(
            "De qual cor é a perspectiva das avaliações desta revisão?",
            json!("white"),
            json!(["white", "black"]),
        ),
        "sofia" | "arthur" if string(e, "uci").len() >= 4 => {
            json!({"kind":"square","text":"De qual casa saiu a peça no último lance?","answer":&string(e,"uci")[..2],"source":"legal_move"})
        }
        "helena" if position["pieces"].is_object() => {
            let mut squares = list(&position["attacked"])
                .iter()
                .filter(|f| {
                    position["pieces"][string(f, "square")]["color"] == e["mover"]
                        && list(&f["defenders"]).is_empty()
                })
                .map(|f| f["square"].clone())
                .collect::<Vec<_>>();
            squares.sort_by_key(Value::to_string);
            json!({"kind":"squares","text":"Quais peças da cor que acabou de jogar estão atacadas e sem defesa geométrica? Pode não haver nenhuma.","answer":squares,"source":"board_attack_map","limits":"Não comprova perda forçada."})
        }
        "elena" if e["after"]["best_san"].is_string() => question(
            "A primeira resposta da variante dá mate imediato?",
            json!(string(&e["after"], "best_san").ends_with('#')),
            json!([true, false]),
        ),
        "darius" if e["classification"]["expected_loss"].is_number() => question(
            "Houve perda de expectativa na busca?",
            json!(e["classification"]["expected_loss"].as_f64().unwrap() > 0.000001),
            json!([true, false]),
        ),
        _ => Value::Null,
    }
}
pub fn explain(e: &Value, c: &Value, requested_level: &str) -> Value {
    let style = method(c);
    let rigor = integer(c, "rigor", 2).clamp(1, 5);
    let level = if requested_level == "auto" {
        c["details"]
            .as_str()
            .filter(|v| ["beginner", "intermediate", "advanced", "master"].contains(v))
            .unwrap_or(if list(&e["facts"]).len() > 8 {
                "advanced"
            } else {
                "intermediate"
            })
    } else {
        requested_level
    };
    let focus = list(&c["focus"]);
    let mut facts = list(&e["facts"]).iter().enumerate().collect::<Vec<_>>();
    facts.sort_by_key(|(i, f)| {
        let uncertainty = if rigor >= 4 && matches!(string(f, "kind"), "heuristic" | "hypothesis") {
            1
        } else {
            0
        };
        (
            uncertainty,
            focus.iter().position(|v| v == &f["concept"]).unwrap_or(99),
            *i,
        )
    });
    let n = match level {
        "beginner" => 1,
        "advanced" => 5,
        "master" => 8,
        _ => 3,
    };
    let chosen = facts.iter().take(n).collect::<Vec<_>>();
    let evidence = chosen
        .iter()
        .map(|(_, f)| string(f, "text"))
        .collect::<Vec<_>>()
        .join(" ");
    let first_line = e["after"]["lines"].get(0).unwrap_or(&Value::Null);
    let sans = list(&first_line["san"])
        .iter()
        .take(if level == "beginner" { 2 } else { 5 })
        .filter_map(Value::as_str)
        .collect::<Vec<_>>();
    let variants = c["variants"].as_bool().unwrap_or(true);
    let demonstrable = !sans.is_empty() && variants;
    let line = if demonstrable {
        format!(
            "Na variante calculada: {}. A linha não esgota todas as respostas.",
            sans.join(" ")
        )
    } else {
        String::new()
    };
    let mut sections = vec![];
    let mut section = |title: &str, text: String| {
        if !text.is_empty() {
            sections.push(json!({"title":title,"text":text}));
        }
    };
    match style {
        "viktor" => {
            section("Estrutura e plano", evidence);
            section("Plano a testar na busca", line);
        }
        "elena" => {
            section("Recursos concretos", evidence);
            section("Teste da combinação", line);
        }
        "arthur" => {
            section("Observações para investigar", evidence);
            section("Conferência da hipótese", line);
        }
        "akira" => {
            section("Resposta adversária e defesa", evidence);
            if let Some(san) = e["after"]["best_san"].as_str() {
                section("Resposta a conferir",format!("A busca indica a resposta legal {san}. Verifique a consequência antes de concluir que a ameaça é inevitável."));
            }
        }
        "leonard" => {
            section("Reis, peões e material", evidence);
            section("Plano concreto do final", line);
        }
        "nexus" => {
            section("Evidências e verificação", evidence);
            section("Limites da busca",format!("Profundidade alcançada: {}. Confiança {}. As avaliações são sempre vistas pelas brancas.",integer(&e["classification"],"depth",0),string(&e["classification"],"confidence")));
            section("Variante de referência", line);
        }
        "marcus" => {
            section("Rotina de verificação", evidence);
            if e["position_after"].is_object() {
                section("Checklist",format!("Xeque na posição: {}. Capturas legais identificadas: {}. Confira depois a segurança da peça que se moveu.",if flag(&e["position_after"],"check"){"sim"}else{"não"},list(&e["position_after"]["captures"]).len()));
            }
            section("Compare sua decisão", line);
        }
        "sofia" => {
            section("Uma mudança de cada vez", evidence);
            if string(e, "uci").len() >= 4 {
                section(
                    "Localize a peça",
                    format!(
                        "Acompanhe a origem {} e o destino {} do movimento {}.",
                        &string(e, "uci")[..2],
                        &string(e, "uci")[2..4],
                        string(e, "san")
                    ),
                );
            }
        }
        "adrian" => {
            section("Atividade e ataque ao rei", evidence);
            section("Teste contra a resposta calculada", line);
        }
        "helena" => {
            section("Observe as casas destacadas", evidence);
            section("Antes de decidir","Diferencie peças atacadas, sem defesa e realmente capturáveis. As marcações geométricas não substituem a legalidade.".into());
        }
        "darius" => {
            section("O que mudou", evidence);
            if let Some(loss) = e["classification"]["expected_loss"].as_f64() {
                section("Compare antes e depois",format!("Perda de expectativa observada: {:.1} pontos percentuais na busca; não é uma probabilidade pessoal de vitória.",loss*100.));
            }
            section("Uma alternativa a investigar", line);
        }
        "elias" => {
            section("Princípio ligado à posição", evidence);
            if let Some((_, f)) = chosen.first() {
                section(
                    "Regra prática, sujeita a cálculo",
                    principle(string(f, "concept")).into(),
                );
            }
        }
        _ => {
            section("Evidências da posição", evidence);
            section("Compare as variantes", line);
        }
    }
    let frequency = integer(
        c,
        "question_frequency",
        if style == "arthur" { 100 } else { 60 },
    )
    .clamp(0, 100);
    let ask = integer(e, "ply", 0).rem_euclid(100) * 37 % 100 < frequency;
    let mut exercise = if ask { prompt(e, style) } else { Value::Null };
    if rigor >= 4 {
        sections.push(json!({"title":"Rigor da conclusão","text":"Separe o fato confirmado da hipótese. Uma variante legal observada não comprova uma sequência forçada contra todas as defesas."}));
    }
    if c["communication"] == "technical" {
        sections.push(json!({"title":"Dados da análise","text":format!("Profundidade {}. Nós após o lance: {}. Tempo de busca após o lance: {:.3} s. Valores limitados ao cálculo registrado.",integer(&e["classification"],"depth",0),integer(&e["after"],"nodes",0),e["after"]["seconds"].as_f64().unwrap_or(0.))}));
    }
    let question = if ask {
        exercise["text"]
            .as_str()
            .unwrap_or_else(|| string(c, "question"))
    } else {
        ""
    }
    .to_owned();
    if exercise.is_object() {
        exercise["coach"] = c["id"].clone();
    }
    if e["visual"].is_object(){
        sections.insert(0,json!({"kind":"move_classification","title":format!("{} {}",string(&e["visual"],"symbol"),string(&e["visual"],"label")),"text":e["visual"]["explanation"]}));
    }
    let mut text = sections
        .iter()
        .map(|s| format!("{}: {}", string(s, "title"), string(s, "text")))
        .collect::<Vec<_>>()
        .join(" ");
    match c["communication"].as_str().unwrap_or("balanced") {
        "gentle" => text = format!("Vamos conferir com calma. {text}"),
        "direct" => text = format!("Confira estes pontos. {text}"),
        _ => {}
    }
    if !question.is_empty() {
        text.push(' ');
        text.push_str(&question);
    }
    let key = string(&e["classification"], "key");
    let expression = if matches!(key, "mistake" | "blunder") {
        "concerned"
    } else if list(&e["badges"])
        .iter()
        .any(|s| s["key"] == "brilliant")
    {
        "surprised"
    } else if style == "arthur" && ask {
        "investigating"
    } else if demonstrable && c["demonstrations"].as_bool().unwrap_or(false) {
        "demonstrating"
    } else if style == "darius" {
        "reflecting"
    } else if e["classification"]["confidence"] == "preliminary" {
        "focused"
    } else if matches!(key, "best" | "excellent") {
        "pleased"
    } else {
        "explaining"
    };
    json!({"coach":c["id"],"intro":c["intro"],"text":text,"question":question,
        "evidence_ids":chosen.iter().map(|(i,_)|*i).collect::<Vec<_>>(),"expression":expression,
        "method":style,"level":level,"rigor":rigor,"sections":sections,"exercise":exercise,
        "demonstrate":demonstrable&&c["demonstrations"].as_bool().unwrap_or(false),
        "variant":if demonstrable{first_line.clone()}else{Value::Null},"question_first":style=="arthur"&&ask,
        "limits":"Ataques geométricos e trocas locais não provam perda forçada. Avaliações e classificações podem mudar com mais profundidade."})
}
