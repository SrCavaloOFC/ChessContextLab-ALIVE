use crate::game::{fen, Result};
use serde::{Deserialize, Serialize};
use shakmaty::{san::SanPlus, uci::UciMove, Chess, Color, Position};
use std::{
    io::{BufRead, BufReader, Write},
    path::Path,
    process::{Child, ChildStdin, Command, Stdio},
    sync::{
        atomic::{AtomicBool, Ordering},
        mpsc::{self, Receiver},
    },
    time::{Duration, Instant},
};

#[cfg(windows)]
fn ansi_path(path: &str) -> Option<Vec<u8>> {
    use windows_sys::Win32::Globalization::{GetACP, WideCharToMultiByte, WC_NO_BEST_FIT_CHARS};
    if path.is_ascii() || unsafe { GetACP() } == 65001 {
        return Some(path.as_bytes().to_vec());
    }
    let wide: Vec<u16> = path.encode_utf16().collect();
    let mut output = vec![0; wide.len() * 4];
    let mut used_default = 0;
    // Both buffers have their actual allocated lengths; the API does not
    // retain the pointers when the conversion returns.
    let written = unsafe {
        WideCharToMultiByte(
            GetACP(),
            WC_NO_BEST_FIT_CHARS,
            wide.as_ptr(),
            wide.len().try_into().ok()?,
            output.as_mut_ptr(),
            output.len().try_into().ok()?,
            std::ptr::null(),
            &mut used_default,
        )
    };
    if written == 0 || used_default != 0 {
        return None;
    }
    output.truncate(written as usize);
    Some(output)
}

#[cfg(windows)]
struct SyzygyAlias {
    path: std::path::PathBuf,
    target: std::path::PathBuf,
}

#[cfg(windows)]
impl SyzygyAlias {
    fn create(target: &Path) -> Option<Self> {
        if !target.is_absolute() || !target.is_dir() {
            return None;
        }
        let public = std::env::var_os("PUBLIC")
            .map(std::path::PathBuf::from)
            .map(|path| path.join("Documents"));
        for root in std::iter::once(std::env::temp_dir()).chain(public) {
            let path = root.join(format!("ccl-syzygy-{}", uuid::Uuid::new_v4()));
            if path.to_str().and_then(ansi_path).is_some()
                && junction::create(target, &path).is_ok()
            {
                return Some(Self {
                    path,
                    target: target.to_path_buf(),
                });
            }
        }
        None
    }
}

#[cfg(windows)]
impl Drop for SyzygyAlias {
    fn drop(&mut self) {
        // Delete only the reparse point and its empty directory. Never
        // recursively delete the external table directory.
        if junction::delete(&self.path).is_ok() {
            let _ = std::fs::remove_dir(&self.path);
        }
    }
}
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub struct ResourceUse {
    pub threads:u32,
    pub hash_mb:u32,
    pub queue_wait_ms:u64,
}
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Eval {
    pub cp: Option<i32>,
    pub mate: Option<i32>,
    pub depth: u32,
    pub nodes: u64,
    #[serde(default)]
    pub table_hits: u64,
    pub pv: Vec<String>,
    pub san: Vec<String>,
    pub wdl: Option<[u32; 3]>,
    pub millis: u128,
    #[serde(default)]
    pub resources:ResourceUse,
}
impl Eval {
    pub fn expectation(&self, white: bool) -> f64 {
        let v = if let Some([w, d, _]) = self.wdl {
            (w as f64 + d as f64 / 2.) / 1000.
        } else if let Some(m) = self.mate {
            if m > 0 {
                1.
            } else {
                0.
            }
        } else {
            1. / (1. + (-(self.cp.unwrap_or(0).clamp(-10000, 10000) as f64) / 240.).exp())
        };
        if white {
            v
        } else {
            1. - v
        }
    }
}
// MultiPV indexes may be updated before the rest of an iteration arrives.
// Retain the last complete set of distinct, scored root moves at one depth.
struct MultiPvEvidence {
    count:usize,
    roots:std::collections::BTreeSet<String>,
    current:std::collections::BTreeMap<(u32,usize),Eval>,
    complete:Option<(u32,Vec<Eval>)>,
}
impl MultiPvEvidence {
    fn new(count:usize,roots:&[String])->Self{Self{count,roots:roots.iter().cloned().collect(),current:Default::default(),complete:None}}
    fn push(&mut self,depth:u32,index:usize,line:Eval){
        if index==0||index>self.count{return;}
        self.current.insert((depth,index),line);
        let group=self.current.range((depth,1)..=(depth,self.count)).map(|(_,line)|line).collect::<Vec<_>>();
        if group.len()!=self.count{return;}
        let distinct=group.iter().filter_map(|line|line.pv.first()).collect::<std::collections::BTreeSet<_>>();
        if distinct.len()!=self.count||(!self.roots.is_empty()&&distinct.iter().any(|root|!self.roots.contains(*root))){return;}
        if self.complete.as_ref().is_none_or(|(previous,_)|depth>=*previous){self.complete=Some((depth,group.into_iter().cloned().collect()));}
    }
    fn finished(&self)->Option<Vec<Eval>>{self.complete.as_ref().map(|(_,lines)|lines.clone())}
}
pub struct Engine {
    child: Child,
    input: ChildStdin,
    rx: Receiver<String>,
    pub name: String,
    pub last_best: String,
    #[cfg(windows)]
    syzygy_alias: Option<SyzygyAlias>,
    _job: crate::job::Job,
    _process: crate::budget::ProcessLease,
    requested_threads:u32,
    priority:u8,
}
impl Engine {
    pub fn spawn(path: &Path) -> Result<Self> {
        let reservation=crate::budget::ProcessLease::acquire()?;
        let mut cmd = Command::new(path);
        cmd.stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null());
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x08000000);
        }
        let mut child = cmd
            .spawn()
            .map_err(|e| format!("Não foi possível abrir Stockfish: {e}"))?;
        let input = child.stdin.take().ok_or("UCI sem stdin")?;
        let out = child.stdout.take().ok_or("UCI sem stdout")?;
        let (tx, rx) = mpsc::channel();
        std::thread::spawn(move || {
            for l in BufReader::new(out).lines() {
                match l {
                    Ok(l) => {
                        if tx.send(l).is_err() {
                            break;
                        }
                    }
                    Err(_) => break,
                }
            }
        });
        let job = crate::job::Job::assign(&mut child)?;
        let mut e = Self {
            child,
            input,
            rx,
            name: String::new(),
            last_best: String::new(),
            #[cfg(windows)]
            syzygy_alias: None,
            _job: job,
            _process:reservation,
            requested_threads:1,
            priority:0,
        };
        e.send("uci")?;
        let start = Instant::now();
        loop {
            let l =
                e.rx.recv_timeout(Duration::from_secs(10))
                    .map_err(|_| "Motor sem resposta UCI")?;
            if let Some(n) = l.strip_prefix("id name ") {
                e.name = n.into()
            }
            if l == "uciok" {
                break;
            }
            if start.elapsed() > Duration::from_secs(15) {
                return Err("UCI excedeu o limite de tempo".into());
            }
        }
        if !e.name.to_lowercase().contains("stockfish") {
            return Err("O binário não se identificou como Stockfish".into());
        }
        e.send("setoption name Threads value 1")?;
        e.send("setoption name Hash value 16")?;
        e.send("setoption name UCI_ShowWDL value true")?;
        e.ready()?;
        Ok(e)
    }
    fn send(&mut self, s: &str) -> Result<()> {
        writeln!(self.input, "{s}")
            .and_then(|_| self.input.flush())
            .map_err(|e| e.to_string())
    }
    fn ready(&mut self) -> Result<()> {
        self.send("isready")?;
        loop {
            if self
                .rx
                .recv_timeout(Duration::from_secs(10))
                .map_err(|_| "Motor não ficou pronto")?
                == "readyok"
            {
                return Ok(());
            }
        }
    }
    pub fn analyse(
        &mut self,
        p: &Chess,
        root: &str,
        history: &[String],
        ms: u64,
        depth: u32,
        skill: u8,
        cancel: &AtomicBool,
    ) -> Result<Eval> {
        self.analyse_lines(p, root, history, ms, depth, skill, 1, cancel)?
            .into_iter()
            .next()
            .ok_or("Motor não retornou evidência suficiente".into())
    }

    pub fn configure(&mut self, threads: u32, hash: u32, syzygy: &str) -> Result<()> {
        self.requested_threads=threads.clamp(1,crate::budget::limits().cpu_threads);
        let hash=self._process.set_hash(hash)?;
        self.send(&format!(
            "setoption name Threads value {}",
            self.requested_threads
        ))?;
        self.send(&format!(
            "setoption name Hash value {}",
            hash
        ))?;
        if syzygy.contains(['\r', '\n']) {
            return Err("Caminho de finais inválido".into());
        }
        #[cfg(windows)]
        {
            // The bundled Windows Stockfish uses the system ANSI code page
            // for filenames received through UCI, including accented paths.
            let mut alias = None;
            let bytes = ansi_path(syzygy).or_else(|| {
                if let Some(link) = self.syzygy_alias.take() {
                    if link.target == Path::new(syzygy) {
                        alias = Some(link);
                    } else {
                        self.syzygy_alias = Some(link);
                    }
                }
                if alias.is_none() {
                    alias = SyzygyAlias::create(Path::new(syzygy));
                }
                ansi_path(alias.as_ref()?.path.to_str()?)
            });
            self.input
                .write_all(b"setoption name SyzygyPath value ")
                .and_then(|_| self.input.write_all(&bytes.unwrap_or_default()))
                .and_then(|_| self.input.write_all(b"\n"))
                .and_then(|_| self.input.flush())
                .map_err(|e| e.to_string())?;
            self.ready()?;
            self.syzygy_alias = alias;
            return Ok(());
        }
        #[cfg(not(windows))]
        self.send(&format!("setoption name SyzygyPath value {syzygy}"))?;
        #[cfg(not(windows))]
        self.ready()
    }

    pub fn analyse_lines(
        &mut self,
        p: &Chess,
        root: &str,
        history: &[String],
        ms: u64,
        depth: u32,
        skill: u8,
        count: usize,
        cancel: &AtomicBool,
    ) -> Result<Vec<Eval>> {
        self.analyse_roots(p, root, history, ms, depth, skill, count, &[], cancel)
    }
    pub fn set_background(&mut self,background:bool){self.priority=u8::from(background);}
    pub fn analyse_roots(
        &mut self,
        p: &Chess,
        root: &str,
        history: &[String],
        ms: u64,
        depth: u32,
        skill: u8,
        count: usize,
        roots: &[String],
        cancel: &AtomicBool,
    ) -> Result<Vec<Eval>> {
        if p.is_game_over() {
            return Ok(vec![Eval {
                cp: if p.is_checkmate() { None } else { Some(0) },
                mate: if p.is_checkmate() {
                    Some(if p.turn() == Color::White { -1 } else { 1 })
                } else {
                    None
                },
                depth: 0,
                nodes: 0,
                table_hits: 0,
                pv: vec![],
                san: vec![],
                wdl: None,
                millis: 0,
                resources:ResourceUse::default(),
            }]);
        }
        let lease=crate::budget::CpuLease::acquire(self.requested_threads,self.priority,cancel)?;
        let result=self.analyse_reserved(p,root,history,ms,depth,skill,count,roots,cancel,&lease);
        if result.is_err(){let _=self.child.kill();let _=self.child.wait();}
        result
    }
    fn analyse_reserved(&mut self,p:&Chess,root:&str,history:&[String],ms:u64,depth:u32,skill:u8,count:usize,roots:&[String],cancel:&AtomicBool,lease:&crate::budget::CpuLease)->Result<Vec<Eval>> {
        self.send(&format!("setoption name Threads value {}",lease.threads))?;
        self.send(&format!(
            "setoption name Skill Level value {}",
            skill.min(20)
        ))?;
        self.send(&format!(
            "setoption name UCI_Chess960 value {}",
            p.castles().mode() == shakmaty::CastlingMode::Chess960
        ))?;
        let count = count.clamp(1, 10).min(if roots.is_empty() {
            p.legal_moves().len()
        } else {
            roots.len()
        });
        self.send(&format!("setoption name MultiPV value {count}"))?;
        self.ready()?;
        let position = if history.is_empty() {
            format!("position fen {root}")
        } else {
            format!("position fen {root} moves {}", history.join(" "))
        };
        self.send(&position)?;
        let ms = ms.clamp(10, 30000);
        for u in roots {
            u.parse::<UciMove>()
                .map_err(|e| e.to_string())?
                .to_move(p)
                .map_err(|e| e.to_string())?;
        }
        self.send(&format!(
            "go movetime {ms} depth {}{}",
            depth.clamp(3, 32),
            if roots.is_empty() {
                String::new()
            } else {
                format!(" searchmoves {}", roots.join(" "))
            }
        ))?;
        let start = Instant::now();
        let mut evaluations = MultiPvEvidence::new(count,roots);
        let coverage_report=std::env::var_os("CCL_UCI_COVERAGE_REPORT");
        let mut coverage_events=std::collections::VecDeque::new();
        let mut stopped = false;
        loop {
            if (cancel.load(Ordering::Relaxed)
                || start.elapsed() > Duration::from_millis(ms + 10000))
                && !stopped
            {
                self.send("stop")?;
                stopped = true
            }
            if start.elapsed() > Duration::from_millis(ms + 13000) {
                let _ = self.child.kill();
                return Err("Motor excedeu o limite de resposta".into());
            }
            let l = match self.rx.recv_timeout(Duration::from_millis(25)) {
                Ok(l) => l,
                Err(mpsc::RecvTimeoutError::Timeout) => continue,
                Err(_) => return Err("Motor foi encerrado".into()),
            };
            if coverage_report.is_some(){if coverage_events.len()>=256{coverage_events.pop_front();}coverage_events.push_back(l.clone());}
            if l.starts_with("info ")
                && l.contains(" score ")
                && !l.contains("upperbound")
                && !l.contains("lowerbound")
            {
                let t: Vec<_> = l.split_whitespace().collect();
                let value = |s: &str| {
                    t.iter()
                        .position(|x| *x == s)
                        .and_then(|i| t.get(i + 1))
                        .copied()
                };
                let score = t.iter().position(|x| *x == "score");
                let mut cp = None;
                let mut mate = None;
                if let Some(i) = score {
                    if let (Some(kind), Some(n)) = (
                        t.get(i + 1),
                        t.get(i + 2).and_then(|n| n.parse::<i32>().ok()),
                    ) {
                        let n = if p.turn() == Color::White { n } else { -n };
                        if *kind == "cp" {
                            cp = Some(n)
                        } else if *kind == "mate" {
                            mate = Some(n)
                        }
                    }
                }
                if cp.is_none() && mate.is_none() {
                    continue;
                }
                let pv = t
                    .iter()
                    .position(|x| *x == "pv")
                    .map(|i| t[i + 1..].iter().map(|s| s.to_string()).collect::<Vec<_>>())
                    .unwrap_or_default();
                let mut q = p.clone();
                let (mut moves, mut sans) = (vec![], vec![]);
                for u in pv.iter().take(16) {
                    let Ok(uci) = u.parse::<UciMove>() else { break };
                    let Ok(m) = uci.to_move(&q) else { break };
                    sans.push(SanPlus::from_move(q.clone(), m).to_string());
                    moves.push(u.clone());
                    q.play_unchecked(m)
                }
                let wdl = t
                    .iter()
                    .position(|x| *x == "wdl")
                    .and_then(|i| {
                        Some([
                            t.get(i + 1)?.parse().ok()?,
                            t.get(i + 2)?.parse().ok()?,
                            t.get(i + 3)?.parse().ok()?,
                        ])
                    })
                    .map(|v: [u32; 3]| {
                        if p.turn() == Color::White {
                            v
                        } else {
                            [v[2], v[1], v[0]]
                        }
                    });
                let depth = value("depth").and_then(|x| x.parse().ok()).unwrap_or(0);
                let index = value("multipv").and_then(|x| x.parse().ok()).unwrap_or(1);
                evaluations.push(
                    depth, index,
                    Eval {
                        cp,
                        mate,
                        depth,
                        nodes: value("nodes").and_then(|x| x.parse().ok()).unwrap_or(0),
                        table_hits: value("tbhits").and_then(|x| x.parse().ok()).unwrap_or(0),
                        pv: moves,
                        san: sans,
                        wdl,
                        millis: 0,
                        resources:ResourceUse{threads:lease.threads,hash_mb:self._process.hash_mb(),queue_wait_ms:lease.wait_ms},
                    },
                );
            }
            if l.starts_with("bestmove ") {
                self.last_best = l.split_whitespace().nth(1).unwrap_or("").to_string();
                if cancel.load(Ordering::Relaxed) {
                    return Err("Análise cancelada".into());
                }
                let mut lines=match evaluations.finished(){Some(lines)=>lines,None=>{
                    if let Some(ref file)=coverage_report{let current=evaluations.current.iter().map(|((depth,index),line)|serde_json::json!({"depth":depth,"index":index,"line":line})).collect::<Vec<_>>();let _=std::fs::write(file,serde_json::to_vec_pretty(&serde_json::json!({"root":root,"history":history,"requested":roots,"count":count,"current":current,"events":coverage_events})).unwrap_or_default());}
                    return Err("Motor não concluiu um conjunto de variantes distintas na mesma profundidade. A comparação é inconclusiva.".into());
                }};
                for e in &mut lines {
                    e.millis = start.elapsed().as_millis();
                }
                if !roots.is_empty()&&roots.iter().any(|root|!lines.iter().any(|line|line.pv.first()==Some(root))){
                    if let Some(ref file)=coverage_report{let _=std::fs::write(file,serde_json::to_vec_pretty(&serde_json::json!({"root":root,"history":history,"requested":roots,"count":count,"lines":lines,"events":coverage_events})).unwrap_or_default());}
                }
                return Ok(lines);
            }
        }
    }
    pub fn alive(&mut self) -> bool {
        matches!(self.child.try_wait(), Ok(None))
    }
    pub fn evaluate_fen(&mut self, text: &str) -> Result<Eval> {
        let p = crate::game::board(text, false)?;
        self.analyse(&p, &fen(&p), &[], 250, 14, 20, &AtomicBool::new(false))
    }
}
#[cfg(test)]
mod multipv_tests{
    use super::*;
    fn line(depth:u32,root:&str)->Eval{Eval{cp:Some(10),mate:None,depth,nodes:1,table_hits:0,pv:if root.is_empty(){vec![]}else{vec![root.to_owned()]},san:vec![],wdl:None,millis:0,resources:Default::default()}}
    #[test]
    fn rank_updates_cannot_replace_a_complete_set_with_duplicate_roots(){
        let roots=vec!["e2e4".into(),"g2g3".into()];let mut evidence=MultiPvEvidence::new(2,&roots);
        evidence.push(12,1,line(12,"e2e4"));assert!(evidence.finished().is_none());
        evidence.push(12,2,line(12,"g2g3"));let complete=evidence.finished().unwrap();
        evidence.push(12,1,line(12,"g2g3"));assert_eq!(evidence.finished().unwrap()[0].pv,complete[0].pv);
        evidence.push(13,1,line(13,"e2e4"));assert_eq!(evidence.finished().unwrap()[0].depth,12);
        evidence.push(13,2,line(13,""));assert_eq!(evidence.finished().unwrap()[0].depth,12);
        evidence.push(13,2,line(13,"a2a3"));assert_eq!(evidence.finished().unwrap()[0].depth,12);
        evidence.push(13,2,line(13,"g2g3"));let latest=evidence.finished().unwrap();assert_eq!(latest[0].depth,13);assert_eq!(latest[0].pv[0],"e2e4");assert_eq!(latest[1].pv[0],"g2g3");
    }
    #[test]
    fn missing_and_empty_variants_never_borrow_a_bestmoves_unrelated_score(){
        let mut evidence=MultiPvEvidence::new(2,&[]);evidence.push(1,1,line(1,"e2e4"));evidence.push(1,2,line(1,""));assert!(evidence.finished().is_none());
        evidence.push(1,2,line(1,"e2e4"));assert!(evidence.finished().is_none());evidence.push(1,2,line(1,"d2d4"));assert_eq!(evidence.finished().unwrap().len(),2);
    }
}
impl Drop for Engine {
    fn drop(&mut self) {
        let _ = self.send("quit");
        let start = Instant::now();
        while start.elapsed() < Duration::from_secs(1) {
            if let Ok(Some(_)) = self.child.try_wait() {
                return;
            }
            std::thread::sleep(Duration::from_millis(20))
        }
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}
