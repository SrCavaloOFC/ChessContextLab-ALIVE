//! Explicitly assisted solo sessions. The ordinary active-game guard stays closed.
use super::*;
use shakmaty::{Chess, Position, Role};
use std::sync::atomic::AtomicBool;

const CHECKLIST: [&str;6] = [
    "Existe algum xeque contra meu rei?",
    "Qual ameaça o adversário criou?",
    "Alguma peça minha está indefesa?",
    "Meu movimento remove alguma defesa?",
    "Existe alguma captura favorável?",
    "Existe alguma resposta tática?",
];
fn active(a: &Alive, d: &Value) -> Result<(Value,Chess)> {
    let g = a.active_game()?.ok_or("Inicie uma sessão educacional assistida.")?;
    if g["mode"]!="education" || !flag(&g,"assisted") || flag(&g,"local") || !g["cup"].is_null() {
        return Err("O coach ao vivo só está disponível em sessões educacionais assistidas contra o computador.".into());
    }
    if g["id"]!=d["id"] || g["revision"]!=d["revision"] {
        return Err("A posição mudou. Atualize a sessão antes de pedir ajuda.".into());
    }
    if flag(&g,"pending") { return Err("Aguarde a resposta do adversário.".into()); }
    let p = chess::replay(&g)?;
    if p.turn().is_white()!=flag(&g,"side") { return Err("Aguarde a sua vez de jogar.".into()); }
    Ok((g,p))
}
fn count(g: &mut Value, kind: &str, level: i64) {
    g["assisted"]=json!(true);
    g["aids"]=json!(integer(g,"aids",0)+1);
    if !g["education"].is_object() { g["education"]=json!({}); }
    g["education"][kind]=json!(integer(&g["education"],kind,0)+1);
    if level>integer(&g["education"],"hint_level",0) { g["education"]["hint_level"]=json!(level); }
}
fn calculate(a: &mut Alive, g: &Value, p: &Chess) -> Result<Value> {
    let settings = a.settings.clone(); let prefs = a.prefs()?;
    let history=list(&g["history"]).iter().map(|m|string(m,"uci").to_owned()).collect::<Vec<_>>();
    let key=json!({"id":g["id"],"root":g["source"]["initial"],"moves":history,"settings":settings,"engine":prefs["engine_path"],"tables":prefs["syzygy"]});
    if let Some(cache)=a.kv("education_evidence")? {
        if cache["key"]==key { return Ok(cache["entry"].clone()); }
    }
    let root=g["source"]["initial"].as_str().unwrap_or(chess::INITIAL);
    let cancel=AtomicBool::new(false);
    let tables=endtables::engine_path(string(&prefs,"syzygy"));
    let engine=a.engine(false)?;
    engine.configure(integer(&settings,"threads",1) as u32,integer(&settings,"hash",128) as u32,&tables)?;
    let lines=engine.analyse_lines(p,root,&history,350,14,20,3,&cancel)?;
    let mut before=super::mind::serialize(p,&lines)?;
    before["draw_claim_available"]=json!(p.halfmoves()>=100||super::mind::repetitions(p,g,history.len())>=3);
    let uci=string(&before,"best").to_owned();let m=chess::mv(p,&uci)?;
    let mut q=p.clone();q.play_unchecked(m);
    let mut extended=history;extended.push(uci.clone());
    let mut after=if q.is_game_over(){
        json!({"terminal":true,"winner":if q.is_checkmate(){Some(p.turn().is_white())}else{None},"cp":if q.is_checkmate(){None}else{Some(0)},"mate":null,"depth":0,"nodes":0,"lines":[]})
    }else{
        super::mind::serialize(&q,&engine.analyse_lines(&q,root,&extended,350,14,20,3,&cancel)?)?
    };
    after["draw_claim_available"]=json!(q.halfmoves()>=100||super::mind::repetitions(&q,g,extended.len()-1)+1>=3);
    let mut entry=super::mind::evidence(p,&q,&json!({"uci":uci}),&before,&after,extended.len(),"educational",false)?;
    entry["hypothetical"]=json!(true);
    a.put("education_evidence",&json!({"key":key,"entry":entry}))?;
    Ok(entry)
}
pub fn request(a: &mut Alive,d: &Value) -> Result<Value> {
    if d["op"]=="options" {
        if let Some(g)=a.active_game()? { if g["mode"]!="education" { a.no_game()?; } }
        return Ok(json!({"coaches":super::mind::catalogue(a)?,"checklist":CHECKLIST}));
    }
    let (mut g,p)=active(a,d)?;
    let op=string(d,"op");
    if op=="answer" {
        let q=a.kv("question5")?.ok_or("Abra uma nova pergunta.")?;
        if q["kind"]!="education" || q["data"]["game"]!=g["id"] || q["data"]["revision"]!=g["revision"] {
            return Err("A pergunta pertence a outra posição. Abra uma nova pergunta.")?;
        }
        let answer=a.answer(d)?;count(&mut g,"answers",0);a.save_game(&mut g)?;
        return Ok(json!({"game":a.public_game(&g)?,"result":answer,"assisted":true,"rating_changed":false}));
    }
    let payload=match op {
        "checklist" => {
            count(&mut g,"checklists",0);
            json!({"checklist":CHECKLIST,"notice":"Rotina de observação voluntária. Marcar os itens não verifica a correção da sua decisão."})
        }
        "question" => {
            let snap=super::mind_semantic::snapshot(&p);
            let kind=d["question_type"].as_str().unwrap_or("check");
            let (prompt,answer_kind,answer,options)=match kind {
                "check" => (CHECKLIST[0],"choice",json!(p.is_check()),json!([true,false])),
                "captures" => ("Quantas capturas legais estão disponíveis agora?","number",json!(list(&snap["captures"]).len()),Value::Null),
                "undefended" => {let mut squares=p.board().into_iter().filter(|(s,pc)|pc.color==p.turn()&&pc.role!=Role::King&&p.board().attacks_to(*s,pc.color,p.board().occupied()).is_empty()).map(|(s,_)|s.to_string()).collect::<Vec<_>>();squares.sort();("Quais peças suas, exceto o rei, não têm defesa geométrica? Pode não haver nenhuma.","squares",json!(squares),Value::Null)},
                _ => return Err("Escolha uma pergunta disponível.".into()),
            };
            count(&mut g,"questions",0);a.save_game(&mut g)?;
            let question=a.question("education",json!({"game":g["id"],"revision":g["revision"],"origin":"education","fen":chess::fen(&p),"prompt":prompt,"answer_kind":answer_kind,"options":options,"assisted":true}),answer,"Conferido com a posição legal atual. Sessão assistida: este resultado não altera rating nem comprova domínio independente.".into())?;
            return Ok(json!({"game":a.public_game(&g)?,"question":question}));
        }
        "hint" => {
            let level=d["level"].as_i64().filter(|n|(1..=6).contains(n)).ok_or("Escolha um nível de dica de 1 a 6.")?;
            let mut hint=json!({"level":level,"squares":[],"line":[],"frames":[],"notice":"Assistência registrada nesta sessão educacional."});
            if level==1 {
                hint["text"]=json!("Comece por xeques, capturas e ameaças. O que mudou no último lance?");
            }else if level==5 {
                let snap=super::mind_semantic::snapshot(&p);
                let attacks=list(&snap["attacked"]).iter().filter(|pc|snap["pieces"][string(pc,"square")]["color"]==chess::color(p.turn())).cloned().collect::<Vec<_>>();
                hint["text"]=json!(if attacks.is_empty(){"Nenhuma peça sua está sob ataque geométrico agora. Isso não exclui uma ameaça estratégica ou uma sequência tática."}else{"Observe as linhas adversárias até as suas peças. São ataques geométricos, sem afirmação de perda forçada."});
                hint["attacks"]=json!(attacks);
            }else{
                let e=calculate(a,&g,&p)?;
                let source=&string(&e,"uci")[..2];
                if level==2 {
                    let f=list(&e["facts"]).iter().find(|f|!matches!(string(f,"concept"),"relocation"|"opening_theory"));
                    let concept=f.map(|f|string(f,"concept")).unwrap_or("observation");
                    let names=super::mind_semantic::concepts();
                    let name=list(&names).iter().find(|n|n[0]==concept).and_then(|n|n[1].as_str()).unwrap_or("Observação");
                    hint["text"]=json!(format!("Investigue este conceito na alternativa calculada: {name}. Ainda não é uma demonstração da solução."));
                }else if level==3 {
                    hint["text"]=json!(format!("A peça considerada pela busca está na região {} e {} do tabuleiro.",if source.as_bytes()[0]<=b'd'{"das colunas a a d"}else{"das colunas e a h"},if source.as_bytes()[1]<=b'4'{"das fileiras 1 a 4"}else{"das fileiras 5 a 8"}));
                }else if level==4 {
                    hint["text"]=json!(format!("Observe a peça em {source}. Confira as respostas antes de decidir."));hint["squares"]=json!([source]);
                }else{
                    let c=if d["coach"]=="auto" {super::mind_coaches::automatic(&e,&super::mind::catalogue(a)?)}else{super::mind::coach(a,d["coach"].as_str().unwrap_or("helena"))?};
                    let moves=texts(&e["before"]["moves"])?;
                    let frames=std::iter::once(chess::fen(&p)).chain(chess::move_line(&chess::fen(&p),&moves,false)?.1.iter().map(|r|string(r,"fen").to_owned()).collect::<Vec<_>>()).collect::<Vec<_>>();
                    hint["text"]=json!(format!("Alternativa calculada: {}. A demonstração é hipotética e não executa lances na partida.",string(&e,"san")));
                    hint["line"]=e["before"]["san"].clone();hint["frames"]=json!(frames);hint["explanation"]=super::mind_coaches::explain(&e,&c,"intermediate");
                }
            }
            count(&mut g,"hints",level);json!({"hint":hint})
        }
        _=>return Err("Ação educacional desconhecida.".into()),
    };
    a.save_game(&mut g)?;
    let mut result=payload;result["game"]=a.public_game(&g)?;Ok(result)
}
