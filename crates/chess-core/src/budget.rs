//! Per-application resource coordination for owned engines and optional model calls.
//! Hash limits are not an RSS limit; unrelated processes remain outside this budget.
use serde::Serialize;
use std::{collections::BTreeMap,sync::{Arc,Condvar,Mutex,OnceLock,atomic::{AtomicBool,Ordering}},time::{Duration,Instant}};

#[derive(Clone,Copy,Debug,Serialize)]
pub struct Limits {
    pub cpu_threads:u32,
    pub engine_processes:u32,
    pub total_hash_mb:u32,
    pub hash_per_engine_mb:u32,
    pub physical_memory_mb:Option<u64>,
    pub initial_available_memory_mb:Option<u64>,
}
fn memory() -> Option<(u64,u64)> {
    #[cfg(windows)]{
        use windows_sys::Win32::System::SystemInformation::{GlobalMemoryStatusEx,MEMORYSTATUSEX};
        // The API writes only to this actual, correctly sized stack allocation.
        let mut status:MEMORYSTATUSEX=unsafe{std::mem::zeroed()};
        status.dwLength=std::mem::size_of::<MEMORYSTATUSEX>() as u32;
        if unsafe{GlobalMemoryStatusEx(&mut status)}!=0 {
            return Some((status.ullTotalPhys/(1024*1024),status.ullAvailPhys/(1024*1024)));
        }
    }
    None
}
fn policy(logical:u32,ram:Option<(u64,u64)>) -> Limits {
    let hash=ram.map(|(total,available)|(total/8).min(available/4).clamp(64,2048)).unwrap_or(256) as u32;
    let processes=ram.map(|(_,available)|if available<2048{2}else{4}).unwrap_or(2);
    Limits{cpu_threads:logical.saturating_sub(1).clamp(1,16),engine_processes:processes,total_hash_mb:hash,hash_per_engine_mb:(hash/processes).max(16),physical_memory_mb:ram.map(|m|m.0),initial_available_memory_mb:ram.map(|m|m.1)}
}
#[derive(Default)]
struct Usage {processes:u32,hash_mb:u32,cpu:u32,next:u64,waiting:BTreeMap<(u8,u64),u32>}
struct Coordinator {limits:Limits,usage:Mutex<Usage>,changed:Condvar}
impl Coordinator {
    fn new(limits:Limits)->Arc<Self>{Arc::new(Self{limits,usage:Mutex::new(Usage::default()),changed:Condvar::new()})}
}
fn global()->&'static Arc<Coordinator>{
    static INSTANCE:OnceLock<Arc<Coordinator>>=OnceLock::new();
    INSTANCE.get_or_init(||Coordinator::new(policy(std::thread::available_parallelism().map(|n|n.get() as u32).unwrap_or(1),memory())))
}
pub fn limits()->Limits{global().limits}
pub fn snapshot()->serde_json::Value{
    let g=global();let u=g.usage.lock().unwrap_or_else(|p|p.into_inner());
    serde_json::json!({"limits":g.limits,"engine_processes":u.processes,"allocated_hash_mb":u.hash_mb,"active_compute_threads":u.cpu,"waiting_compute_requests":u.waiting.len(),"scope":"application_process","model_concurrency":1,"rss_limited":false})
}
pub struct ProcessLease {owner:Arc<Coordinator>,hash:u32}
impl ProcessLease {
    pub fn acquire()->Result<Self,String>{Self::from(global().clone())}
    fn from(owner:Arc<Coordinator>)->Result<Self,String>{
        let mut u=owner.usage.lock().map_err(|_|"Orçamento de motores indisponível.")?;
        if u.processes>=owner.limits.engine_processes{return Err("Limite global de motores ocupado. Aguarde uma busca terminar ou cancele a análise anterior.".into());}
        u.processes+=1;u.hash_mb+=16;drop(u);Ok(Self{owner,hash:16})
    }
    pub fn set_hash(&mut self,requested:u32)->Result<u32,String>{
        let amount=requested.clamp(16,self.owner.limits.hash_per_engine_mb);
        let mut u=self.owner.usage.lock().map_err(|_|"Orçamento de hash indisponível.")?;
        u.hash_mb=u.hash_mb-self.hash+amount;self.hash=amount;Ok(amount)
    }
    pub fn hash_mb(&self)->u32{self.hash}
}
impl Drop for ProcessLease {
    fn drop(&mut self){let mut u=self.owner.usage.lock().unwrap_or_else(|p|p.into_inner());u.processes-=1;u.hash_mb-=self.hash;self.owner.changed.notify_all();}
}
pub struct CpuLease {owner:Arc<Coordinator>,pub threads:u32,pub wait_ms:u64}
impl CpuLease {
    /// Lower priority values run first; equal priorities retain submission order.
    pub fn acquire(requested:u32,priority:u8,cancel:&AtomicBool)->Result<Self,String>{Self::from(global().clone(),requested,priority,cancel)}
    fn from(owner:Arc<Coordinator>,requested:u32,priority:u8,cancel:&AtomicBool)->Result<Self,String>{
        let started=Instant::now();let mut u=owner.usage.lock().map_err(|_|"Orçamento de CPU indisponível.")?;
        let id=(priority,u.next);u.next=u.next.wrapping_add(1);u.waiting.insert(id,requested.max(1));
        loop{
            if cancel.load(Ordering::Relaxed){u.waiting.remove(&id);owner.changed.notify_all();return Err("Busca cancelada enquanto aguardava recursos.".into());}
            let available=owner.limits.cpu_threads-u.cpu;
            if available>0&&u.waiting.first_key_value().map(|(key,_)|*key)==Some(id){
                let threads=requested.clamp(1,owner.limits.cpu_threads).min(available);u.waiting.remove(&id);u.cpu+=threads;drop(u);
                return Ok(Self{owner,threads,wait_ms:started.elapsed().as_millis().min(u64::MAX as u128) as u64});
            }
            u=owner.changed.wait_timeout(u,Duration::from_millis(25)).map_err(|_|"Fila de CPU indisponível.")?.0;
        }
    }
}
impl Drop for CpuLease {
    fn drop(&mut self){let mut u=self.owner.usage.lock().unwrap_or_else(|p|p.into_inner());u.cpu-=self.threads;self.owner.changed.notify_all();}
}
#[cfg(test)]
mod tests{
    use super::*;
    fn small()->Arc<Coordinator>{Coordinator::new(policy(3,Some((4096,1024))))}
    #[test]
    fn memory_process_and_hash_limits_hold_across_live_leases(){
        let g=small();let mut a=ProcessLease::from(g.clone()).unwrap();let mut b=ProcessLease::from(g.clone()).unwrap();
        assert!(ProcessLease::from(g.clone()).is_err());assert_eq!(a.set_hash(4096).unwrap(),128);assert_eq!(b.set_hash(4096).unwrap(),128);
        assert_eq!(g.usage.lock().unwrap().hash_mb,256);drop(a);assert!(ProcessLease::from(g.clone()).is_ok());drop(b);
        assert_eq!(g.usage.lock().unwrap().processes,0);assert_eq!(g.usage.lock().unwrap().hash_mb,0);
    }
    #[test]
    fn waiting_cpu_work_is_cancellable_and_never_oversubscribes(){
        let g=small();let held=CpuLease::from(g.clone(),32,0,&AtomicBool::new(false)).unwrap();assert_eq!(held.threads,2);
        let cancel=Arc::new(AtomicBool::new(false));let (worker_g,worker_cancel)=(g.clone(),cancel.clone());
        let worker=std::thread::spawn(move||CpuLease::from(worker_g,2,1,&worker_cancel).map(|_|()));
        let deadline=Instant::now()+Duration::from_secs(2);
        while g.usage.lock().unwrap().waiting.is_empty(){assert!(Instant::now()<deadline);std::thread::yield_now();}
        cancel.store(true,Ordering::Relaxed);assert!(worker.join().unwrap().is_err());assert!(g.usage.lock().unwrap().waiting.is_empty());
        drop(held);let first=CpuLease::from(g.clone(),1,0,&AtomicBool::new(false)).unwrap();let second=CpuLease::from(g.clone(),2,0,&AtomicBool::new(false)).unwrap();assert_eq!(second.threads,1);assert_eq!(g.usage.lock().unwrap().cpu,2);drop((first,second));assert_eq!(g.usage.lock().unwrap().cpu,0);
    }
    #[test]
    fn policy_leaves_ui_capacity_and_uses_a_conservative_unknown_memory_fallback(){
        let one=policy(1,Some((512,256)));assert_eq!(one.cpu_threads,1);assert_eq!(one.engine_processes,2);assert_eq!(one.total_hash_mb,64);
        let unknown=policy(64,None);assert_eq!(unknown.cpu_threads,16);assert_eq!(unknown.total_hash_mb,256);assert_eq!(unknown.engine_processes,2);
    }
    #[test]
    fn foreground_work_precedes_queued_background_work(){
        let g=small();let held=CpuLease::from(g.clone(),2,0,&AtomicBool::new(false)).unwrap();
        let (tx,rx)=std::sync::mpsc::channel();let release=Arc::new((Mutex::new(false),Condvar::new()));
        let (bg_g,bg_tx)=(g.clone(),tx.clone());
        let background=std::thread::spawn(move||{let _lease=CpuLease::from(bg_g,2,1,&AtomicBool::new(false)).unwrap();bg_tx.send("background").unwrap();});
        let deadline=Instant::now()+Duration::from_secs(2);
        while g.usage.lock().unwrap().waiting.len()!=1{assert!(Instant::now()<deadline);std::thread::yield_now();}
        let (fg_g,fg_release)=(g.clone(),release.clone());
        let foreground=std::thread::spawn(move||{let _lease=CpuLease::from(fg_g,2,0,&AtomicBool::new(false)).unwrap();tx.send("foreground").unwrap();let mut ready=fg_release.0.lock().unwrap();while !*ready{ready=fg_release.1.wait(ready).unwrap();}});
        while g.usage.lock().unwrap().waiting.len()!=2{assert!(Instant::now()<deadline);std::thread::yield_now();}
        drop(held);let first=rx.recv_timeout(Duration::from_secs(2));
        *release.0.lock().unwrap()=true;release.1.notify_all();foreground.join().unwrap();background.join().unwrap();
        assert_eq!(first.unwrap(),"foreground");assert_eq!(rx.recv_timeout(Duration::from_secs(2)).unwrap(),"background");
    }
}
