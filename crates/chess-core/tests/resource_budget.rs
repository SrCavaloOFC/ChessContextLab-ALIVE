#![cfg(windows)]
use ccl_core::{budget,engine::Engine,game};
use shakmaty::Position;
use std::{path::PathBuf,sync::{Arc,Barrier,atomic::{AtomicBool,AtomicUsize,Ordering}},time::{Duration,Instant}};

#[test]
fn real_engines_share_resources_and_cancel_before_starting_queued_work(){
    let path=std::env::var_os("CCL_TEST_ENGINE").map(PathBuf::from).unwrap_or_else(||PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../src-alive/resources/engine/stockfish/stockfish-windows-x86-64.exe"));
    assert!(path.is_file(),"Resource qualification requires the bundled Stockfish binary");
    let limits=budget::limits();let n=limits.engine_processes as usize;
    let mut engines=Vec::new();
    for _ in 0..n {let mut engine=Engine::spawn(&path).unwrap();engine.configure(32,4096,"").unwrap();engines.push(engine);}
    assert!(Engine::spawn(&path).is_err());let configured=budget::snapshot();assert_eq!(configured["engine_processes"],limits.engine_processes);assert!(configured["allocated_hash_mb"].as_u64().unwrap()<=limits.total_hash_mb as u64);
    let held=budget::CpuLease::acquire(limits.cpu_threads,0,&AtomicBool::new(false)).unwrap();
    let start=Arc::new(Barrier::new(n+1));let done=Arc::new(AtomicUsize::new(0));let signals=(0..n).map(|_|Arc::new(AtomicBool::new(false))).collect::<Vec<_>>();
    let handles=engines.into_iter().enumerate().map(|(i,mut engine)|{
        let (start,done,cancel)=(start.clone(),done.clone(),signals[i].clone());
        std::thread::spawn(move||{start.wait();let p=shakmaty::Chess::default();let result=engine.analyse_lines(&p,&game::fen(&p),&[],500,28,20,3,&cancel);done.fetch_add(1,Ordering::SeqCst);result})
    }).collect::<Vec<_>>();start.wait();
    let deadline=Instant::now()+Duration::from_secs(10);
    while budget::snapshot()["waiting_compute_requests"].as_u64()!=Some(n as u64){assert!(Instant::now()<deadline,"Workers failed to enter resource queue");std::thread::sleep(Duration::from_millis(5));}
    signals[n-1].store(true,Ordering::Relaxed);
    while done.load(Ordering::SeqCst)==0{assert!(Instant::now()<deadline,"Queued cancellation failed");std::thread::sleep(Duration::from_millis(5));}
    drop(held);let mut samples=vec![];
    while done.load(Ordering::SeqCst)<n{
        let s=budget::snapshot();assert!(s["active_compute_threads"].as_u64().unwrap()<=limits.cpu_threads as u64);assert!(s["allocated_hash_mb"].as_u64().unwrap()<=limits.total_hash_mb as u64);samples.push(s);
        assert!(Instant::now()<deadline,"Real engine resource stress timed out");std::thread::sleep(Duration::from_millis(5));
    }
    let mut searches=vec![];
    for (i,h) in handles.into_iter().enumerate(){let result=h.join().unwrap();if i==n-1{assert!(result.unwrap_err().contains("aguardava recursos"));}else{let lines=result.unwrap();assert_eq!(lines.len(),3);for e in &lines {assert!(e.resources.threads>0&&e.resources.threads<=limits.cpu_threads);assert!(e.resources.hash_mb<=limits.hash_per_engine_mb);let mut p=shakmaty::Chess::default();for u in &e.pv {let m=u.parse::<shakmaty::uci::UciMove>().unwrap().to_move(&p).unwrap();p.play_unchecked(m);}}searches.push(lines);}}
    let after=budget::snapshot();assert_eq!(after["engine_processes"],0);assert_eq!(after["allocated_hash_mb"],0);assert_eq!(after["active_compute_threads"],0);assert_eq!(after["waiting_compute_requests"],0);
    assert!(samples.iter().any(|s|s["active_compute_threads"].as_u64().unwrap()>0));
    if let Some(file)=std::env::var_os("CCL_BUDGET_REPORT") {std::fs::write(file,serde_json::to_vec_pretty(&serde_json::json!({"status":"passed","kind":"real Stockfish process integration","limits":limits,"configured":configured,"searches":searches,"samples":samples,"after":after,"rss_limited":false})).unwrap()).unwrap();}
}
