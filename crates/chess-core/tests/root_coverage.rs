use ccl_core::{engine::Engine,game};
use shakmaty::Position;
use std::{path::PathBuf,sync::atomic::AtomicBool};

#[test]
fn short_root_searches_keep_each_requested_move_at_a_common_depth(){
    let Some(path)=std::env::var_os("CCL_TEST_ENGINE").map(PathBuf::from)else{return;};
    let mut engine=Engine::spawn(&path).unwrap();engine.configure(4,32,"").unwrap();
    let root=game::fen(&shakmaty::Chess::default());let history=vec!["f2f3".to_owned(),"e7e5".to_owned()];let mut board=shakmaty::Chess::default();
    for text in &history{let movement=text.parse::<shakmaty::uci::UciMove>().unwrap().to_move(&board).unwrap();board.play_unchecked(movement);}
    let roots=vec!["e2e4".to_owned(),"g2g3".to_owned()];
    let rounds=std::env::var("CCL_ROOT_STRESS_ROUNDS").ok().and_then(|v|v.parse::<usize>().ok()).unwrap_or(80).clamp(1,600);
    for run in 0..rounds{
        let lines=engine.analyse_roots(&board,&root,&history,30,22,20,2,&roots,&AtomicBool::new(false)).unwrap();
        assert_eq!(lines.len(),2,"run{run}: {lines:?}");
        for requested in &roots{assert!(lines.iter().any(|line|line.pv.first()==Some(requested)),"Missing {requested}, run{run}: {lines:?}");}
        assert_eq!(lines[0].depth,lines[1].depth);for line in &lines{let mut p=board.clone();for text in &line.pv{let movement=text.parse::<shakmaty::uci::UciMove>().unwrap().to_move(&p).unwrap();p.play_unchecked(movement);}}
    }
}
