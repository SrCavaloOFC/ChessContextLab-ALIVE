import {testProfile} from './test-profile.mjs';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs/promises';
import path from 'node:path';

const root=path.resolve(import.meta.dirname,'..');
const resources=process.env.CCL_ALIVE_RESOURCES||path.join(root,'src-alive/resources');
const exe=process.env.CCL_ALIVE_APP||path.join(root,'target/debug/chess-context-lab-alive.exe');
const profile=await testProfile(root,'alive-api-profile-');
const steps=[];
let child,base;
async function open(){
    child=spawn(exe,['--server-test','--data-dir',profile,'--resources',resources],{windowsHide:true,stdio:['pipe','pipe','pipe']});
    child.stderr.on('data',b=>process.stderr.write(b));
    const port=await new Promise((resolve,reject)=>{createInterface({input:child.stdout}).once('line',resolve);child.once('exit',c=>reject(Error('Backend encerrou: '+c)));});base=`http://127.0.0.1:${port}`;
}
async function close(){if(!child)return;const process=child;child=null;process.stdin.end('quit\n');await new Promise(resolve=>{process.once('exit',resolve);setTimeout(()=>{process.kill();resolve()},3000).unref()});}
async function api(route,body){const r=await fetch(`${base}/api/${route}`,body===undefined?{}:{method:'POST',headers:{'X-Chess-Lab':'1','Content-Type':'application/json'},body:JSON.stringify(body)});const result=await r.json();if(!r.ok)throw Error(result.error);return result;}
async function upload(route,text){const r=await fetch(`${base}/api/${route}`,{method:'POST',headers:{'X-Chess-Lab':'1','Content-Type':'application/octet-stream'},body:text});const result=await r.json();if(!r.ok)throw Error(result.error);return result;}
const finish=g=>api('finish',{id:g.id,revision:g.revision});
const move=(g,uci,extra={})=>api('move',{id:g.id,revision:g.revision,uci,...extra});
const command=(cmd,p={},a)=>api(`tactic/${cmd}`,{...p,token:a?.token});
function puzzle(pid){const db=new DatabaseSync(path.join(profile,'data/tactics.sqlite3'),{readOnly:true});try{return db.prepare('SELECT * FROM puzzles WHERE id=?').get(pid)}finally{db.close()}}
async function solve(a){const line=puzzle(a.pid).line.split(' ');for(let i=a.done.length;i<line.length;i+=2)a=await command('move',{uci:line[i]},a);assert.equal(a.result,'solved');return a;}
function done(label){steps.push(label);console.log('OK',label);}

try{
    await open();await api('prefs',{autoReview:false,spaced:true});await api('settings',{threads:1,hash:32,skill:8,depth:10,multipv:2,search_ms:100});
    let dash=await api('dashboard');assert.equal(dash.bank,102347);assert.equal(dash.bots.length,32);assert.equal((await api('health')).total,5004);
    for(const mode of ['context','real','masters','tactical','reaction','defense','turnaround','chaos','mystery','engine','local','custom','odds','blindgame']){
        let game=await api('start',{mode,side:'white',level:1400,omit:'a2',fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',bot:0});assert.equal(game.mode,mode);assert.ok(game.legal.length>0);assert.equal(game.source,undefined);await finish(game);
    }
    for(let i=0;i<16;i++){const game=await api('start',{mode:'ending',ending:i});assert.ok(game.legal.length>0);await finish(game);}
    for(let bot=0;bot<32;bot++){let g=await api('start',{mode:'bot',bot,side:'black'});assert.equal(g.history.length,1,`bot ${bot}`);assert.ok(g.legal.length>0);await finish(g);}
    done('Todas as modalidades iniciais, 32 adversários e 16 finais');
    let g=await api('start',{mode:'chess960',index960:518,local:true});assert.equal(g.index960,518);for(const u of ['g1f3','g8f6','e2e3','e7e6','f1e2','f8e7','e1h1'])g=await move(g,u);assert.equal(g.history.at(-1).san,'O-O');assert.equal(g.history.at(-1).taken,'');await finish(g);assert.match((await api('pgn',{id:g.id})).pgn,/Variant "Chess960"/);
    g=await api('start',{mode:'local',base:60,inc:7});g=await move(g,'e2e4');assert.ok(g.clock.white>65);g=await api('undo',{id:g.id,revision:g.revision});assert.equal(g.history.length,0);g=await api('restart',{id:g.id,revision:g.revision});assert.equal(g.clock.inc,7);await finish(g);
    g=await api('start',{mode:'local',base:1});await new Promise(r=>setTimeout(r,1200));g=await api('state?id='+g.id);assert.equal(g.result,'0-1');assert.equal(g.clock.white,0);
    g=await api('start',{mode:'local'});for(const u of ['g1f3','g8f6','f3g1','f6g8','g1f3','g8f6','f3g1','f6g8'])g=await move(g,u);assert.equal(g.result,'1/2-1/2');
    done('Chess960, roque, relógio, incremento, desfazer e empate por repetição');
    g=await api('start',{mode:'context',side:'black',game_id:1});assert.equal(g.history[0].san,'e4');g=await move(g,'e7e5');assert.equal(g.history[2].san,'f4');g=await move(g,'d7d5');g=await finish(g);assert.equal(g.engine_from,5);assert.equal(g.source.White,'Adolf Anderssen');const parent=g.id;
    let mirror=await api('start',{mode:'mirror',mirror:parent});mirror=await finish(mirror);assert.ok(mirror.comparison.common>=0);
    let branch=await api('start',{mode:'branch',parent,fork:2});await assert.rejects(move(branch,'e7e5'));branch=await move(branch,'c7c5');branch=await finish(branch);assert.equal(branch.comparison5.old.san,'e5');assert.equal(branch.comparison5.new.san,'c5');
    done('Context, desvio, Espelho e alternativa Multiverse');
    let cup=await api('experience',{cmd:'arena',op:'create',bots:[0,1,2],clock:'0+0',season:'month'});let match=await api('start',{mode:'bot',cup:cup.id,roundID:0});await api('resign',{id:match.id,revision:match.revision});cup=await api('experience',{cmd:'arena',op:'run',id:cup.id});assert.ok(cup.running);for(let i=0;i<30&&cup.games[1].n===0;i++){await new Promise(r=>setTimeout(r,100));cup=await api('experience',{cmd:'arena',op:'view',id:cup.id});}assert.ok(cup.games[1].n>0);cup=await api('experience',{cmd:'arena',op:'pause',id:cup.id});assert.equal(cup.running,false);
    done('Arena, rodada humana, confronto automático e pausa');
    let a=await command('start',{mode:'rated',theme:'mateIn1',band:'easy'});assert.equal(a.line,undefined);a=await command('hint',{},a);assert.equal(a.hint.length,2);a=await command('favorite',{},a);assert.equal(a.favorite,true);a=await solve(a);assert.ok(a.competitive);const points=a.ratingAfter;
    a=await command('start',{mode:'rated',source:'favorites'});a=await solve(a);assert.equal(a.competitive,false);assert.equal(a.ratingAfter,points);
    a=await command('start',{mode:'daily'});const daily=a.pid;a=await solve(a);assert.equal(a.completed,true);a=await command('start',{mode:'daily'});assert.equal(a.pid,daily);a=await solve(a);assert.equal(a.completed,false);
    a=await command('start',{mode:'survival',lives:1});a=await solve(a);a=await command('start',{mode:'survival',next:true});assert.equal(a.series.solved,1);a=await command('abandon',{},a);assert.ok(a.series.ended);
    a=await command('start',{mode:'race',limit:60});const deadline=a.deadline;a=await solve(a);a=await command('start',{mode:'race',next:true});assert.equal(a.deadline,deadline);a=await command('assist',{},a);assert.equal(a.result,null);assert.equal(a.gradedResult,'assisted');
    a=await command('start',{mode:'free',size:2});a=await solve(a);a=await command('start',{mode:'free',next:true});a=await solve(a);assert.ok(a.session.end);assert.equal(a.session.correct,2);
    done('Problemas competitivos, favoritos, diário, sobrevivência, corrida e sessão');
    const study=await api('study',{pgn:'1. e4 e5 2. Nf3 Nc6 3. Bb5 *',search:true,export:true});assert.equal(study.history.length,5);assert.ok(study.lines.length>=2);assert.match(study.pgn,/Bb5/);
    const opening=await api('experience',{cmd:'explore',moves:['e2e4']});assert.ok(opening.total>0);const saved=await api('experience',{cmd:'saveLine',moves:['e2e4'],side:'white',note:'Teste repertório'});assert.equal(saved.saved[0].note,'Teste repertório');
    const pgn='[Event "Import Test"]\n[White "José Teste"]\n[Black "Outra Pessoa"]\n[Date "2026.12.18"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 1-0\n';assert.equal((await upload('import',pgn)).added,1);assert.equal((await upload('import',pgn)).duplicate,1);assert.equal((await api('games?player=jose%20teste')).total,1);
    const csv=await fs.readFile(path.join(resources,'puzzles/lichess.csv'),'utf8');const sample=csv.split(/\r?\n/).slice(0,4).join('\n');const imported=await upload('csv',sample);assert.equal(imported.duplicate,3);
    done('Análise MultiPV, repertório, importação PGN e CSV');
    await api('prefs',{name:'Perfil original',autoReview:false});const backup=await api('backup',{});const r=await fetch(base+'/api/backup?file='+encodeURIComponent(backup.file));assert.ok(r.ok);assert.ok((await r.arrayBuffer()).byteLength>1000);
    await api('prefs',{name:'Alterado'});await api('restore',{file:backup.file});await close();await open();dash=await api('dashboard');assert.equal(dash.profile.name,'Perfil original');assert.equal((await api('games?player=jose%20teste')).total,1);assert.ok(await fs.stat(path.join(profile,'games/imported')));
    assert.equal((await api('experience',{cmd:'academy'})).length,12);for(const [id,uci] of ['e1g1','b2g7','g1f3','b5c7','a1d1','d1e2','b7b8r','e5d6','f4d6','b1c3','g4e6','d1d4'].entries()){assert.equal((await api('experience',{cmd:'lesson',id,uci})).ok,true,`aula ${id}`);}assert.equal((await api('experience',{cmd:'journey'})).nodes.length,10);
    done('Backup no formato ALIVE, restauração em nova abertura e persistência');
    await fs.writeFile(path.join(root,'reports','alive-api-integration.json'),JSON.stringify({status:'passed',steps,profile,app:exe},null,2));
}finally{await close();}

