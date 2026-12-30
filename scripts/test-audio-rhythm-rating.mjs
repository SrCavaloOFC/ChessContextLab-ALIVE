import assert from 'node:assert/strict';
import path from 'node:path';import {DatabaseSync} from 'node:sqlite';import {randomUUID} from 'node:crypto';
import {flowHarness,receipt} from './flow-harness.mjs';
const h=await flowHarness('audio-rhythm-rating-'),checks=[],errors=[],timings=[];
const pass=s=>{checks.push(s);console.log('OK',s);},pause=ms=>new Promise(r=>setTimeout(r,ms));
const db=fn=>{const d=new DatabaseSync(path.join(h.profile,'data/training.sqlite3'));d.exec('PRAGMA busy_timeout=5000');try{return fn(d);}finally{d.close();}};
const bank=new DatabaseSync(path.join(h.profile,'data/tactics.sqlite3'),{readOnly:true});
const puzzle=id=>bank.prepare('SELECT * FROM puzzles WHERE id=?').get(id);
const candidates=bank.prepare("SELECT id FROM puzzles WHERE themes LIKE '%mateIn1%' AND instr(line,' ')=0 AND id!='02GOZ' ORDER BY id LIMIT 80").all().map(p=>p.id);
const rows=()=>db(d=>d.prepare('SELECT * FROM attempts ORDER BY id').all()),rating=async()=>(await h.api('dashboard')).stats.rate;
const command=(cmd,a,extra={})=>h.api('tactic/'+cmd,{token:a.token,revision:a.revision||0,...extra});
async function seed(pid='02GOZ',mode='rated'){
 const p=puzzle(pid);assert.ok(p);const a={pid,token:randomUUID(),revision:0,mode,line:p.line.split(' '),done:[],hints:0,eligible:mode==='rated',result:null,start:Date.now()/1000};
 db(d=>d.prepare("INSERT INTO kv(key,payload) VALUES('attempt',?) ON CONFLICT(key) DO UPDATE SET payload=excluded.payload").run(JSON.stringify(a)));return h.api('tactic/state',{});
}
async function wrong(a){for(const u of a.legal){if(u===puzzle(a.pid).line.split(' ')[a.done.length])continue;const v=await h.api('study',{fen:a.current,moves:[u]});if(!v.history[0].san.endsWith('#'))return u;}throw Error('No legal non-mating fixture');}
async function solve(a){const line=puzzle(a.pid).line.split(' ');for(let i=a.done.length;i<line.length;i+=2)a=await command('move',a,{uci:line[i]});assert.equal(a.result,'solved');return a;}
async function ready(id){const end=Date.now()+15000;while(Date.now()<end){const g=await h.api('state?id='+id);if(!g.pending)return g;await pause(25);}throw Error('Opponent timeout '+id);}
async function finish(g){g=await h.api('state?id='+g.id);return h.api('finish',{id:g.id,revision:g.revision});}
let page;
try{
 await h.api('prefs',{autoReview:false,pack:'standard',mute:true,mind:{coach:'elena',puzzleCoach:'elena',puzzleCoachChosen:true,profile:'eco'}});
 await h.api('settings',{threads:1,hash:32,depth:8,skill:8,search_ms:80});
 let before=await rating(),count=rows().length,a=await seed(),bad=await wrong(a);
 a=await command('move',a,{uci:bad});assert.equal(a.delta,-10);assert.equal(a.ratingAfter,before-10);assert.equal(a.result,null);
 const grade=rows().at(-1);for(let i=0;i<3;i++)a=await command('move',a,{uci:bad});a=await command('hint',a);a=await command('reveal',a);a=await solve(a);
 assert.equal(a.ratingAfter,before-10);assert.equal(await rating(),before-10);assert.equal(rows().length,count+1);assert.deepEqual(rows().at(-1),grade);
 pass('Primeiro erro desconta10 uma vez; repetir, pedir dica, revelar e concluir mantém a mesma pontuação');

 before=await rating();count=rows().length;a=await seed(candidates.shift());bad=await wrong(a);
 a=await command('hint',a);assert.equal(a.delta,-15);assert.equal(a.ratingAfter,before-15);assert.equal(a.result,null);const token=a.token;
 for(let i=0;i<3;i++)a=await command('hint',a);for(let i=0;i<2;i++)a=await command('move',a,{uci:bad});a=await command('reveal',a);
 assert.equal(a.token,token);assert.equal(a.delta,-15);assert.equal(a.result,null);a=await solve(a);assert.equal(await rating(),before-15);assert.equal(rows().length,count+1);assert.equal(rows().at(-1).result,'assisted');
 pass('Primeira dica desconta15 imediatamente; dicas, erros e solução posteriores não aumentam a perda nem geram ganho');

 before=await rating();a=await seed('03IcO');const line=puzzle(a.pid).line.split(' ');a=await command('move',a,{uci:line[0]});const prefix=[...a.done],fen=a.current;
 a=await command('hint',a);assert.equal(a.delta,-15);assert.deepEqual(a.done,prefix);bad=await wrong(a);a=await command('move',a,{uci:bad});assert.equal(a.current,fen);assert.deepEqual(a.done,prefix);a=await solve(a);assert.equal(await rating(),before-15);
 pass('Dica após o primeiro lance correto cobra15 uma vez e preserva o prefixo, inclusive após erro no segundo lance');

 before=await rating();a=await seed(candidates.shift());a=await command('reveal',a);assert.equal(a.delta,-15);assert.equal(a.result,null);a=await solve(a);assert.equal(await rating(),before-15);
 before=await rating();a=await seed(candidates.shift());a=await command('move',a,{uci:await wrong(a)});assert.equal(a.delta,-10);assert.equal(await rating(),before-10);a=await solve(a);
 before=await rating();a=await seed(candidates.shift());a=await solve(a);assert.ok(a.delta>0);assert.equal(await rating(),before+a.delta);
 before=await rating();a=await seed(a.pid,'free');a=await command('hint',a);a=await solve(a);assert.equal(a.delta,0);assert.equal(await rating(),before);
 pass('Outro problema tem sua própria penalidade; solução direta conta como ajuda, acerto limpo ganha pontos e treino livre não altera rating');

 a=await seed(candidates.shift());before=await rating();count=rows().length;
 const duplicate=await Promise.allSettled([command('hint',a),command('hint',a)]);assert.equal(duplicate.filter(r=>r.status==='fulfilled').length,1);a=await h.api('tactic/state',{});assert.equal(rows().length,count+1);assert.equal(await rating(),before-15);a=await command('hint',a);assert.equal(rows().length,count+1);await solve(a);
 a=await seed(candidates.shift());before=await rating();count=rows().length;
 db(d=>d.exec("CREATE TRIGGER fail_audio_grade BEFORE INSERT ON attempts BEGIN SELECT RAISE(ABORT,'fixture grade failure'); END"));
 await assert.rejects(()=>command('hint',a),/fixture grade failure/);assert.equal(rows().length,count);assert.equal(await rating(),before);assert.equal((await h.api('tactic/state',{})).hints,0);
 db(d=>d.exec('DROP TRIGGER fail_audio_grade'));a=await command('hint',a);assert.equal(a.delta,-15);assert.equal(rows().length,count+1);await solve(a);
 pass('Requisições concorrentes não duplicam a perda; falha de gravação reverte a nota e permite cobrar uma única vez ao tentar novamente');

 db(d=>{const p=JSON.parse(d.prepare("SELECT payload FROM kv WHERE key='prefs'").get().payload);delete p.audioVersion;p.pack='wood';p.flowReviewSound=false;p.volume=37;p.tableAmbience='soft';p.flow={rhythm:'instant'};d.prepare("UPDATE kv SET payload=? WHERE key='prefs'").run(JSON.stringify(p));});
 const migrated=(await h.api('dashboard')).profile;assert.equal(migrated.pack,'standard');assert.equal(migrated.flowReviewSound,true);assert.equal(migrated.volume,37);assert.equal(migrated.tableAmbience,'none');assert.equal(migrated.flow.rhythm,'natural');
 page=await h.page({setup:p=>p.on('pageerror',e=>errors.push(e.message))});await page.click('#settings');await page.click('[data-aurea-category=audio]');
 assert.equal(await page.locator('[data-snd]').count(),9);assert.deepEqual(await page.locator('[data-pref=pack] option').allTextContents(),['Padrão','Metal','Mármore','Silencioso']);await page.locator('#settingsModal .close').click();
 const extra=await page.evaluate(async()=>{await savePrefs({mute:false,volume:50,disabled:[]});wake();await ContextResonance.preload(pref.pack,ac);const events=[],listen=e=>events.push(e.detail);addEventListener('resonance:play',listen);for(const name of ['low','award','right','wrong','champion','daily','interface','review','illegal'])tone(name);removeEventListener('resonance:play',listen);return {keys:Object.keys(sounds),events};});assert.equal(extra.keys.length,9);assert.deepEqual(extra.events,[]);
 pass('Somente nove efeitos e três pacotes aparecem; sons extras não tocam e preferências antigas migram sem perder volume');

 await h.api('prefs',{flow:{rhythm:'instant'}});
 const bots=(await h.api('dashboard')).bots;
 for(const bot of bots){let g=await h.api('start',{mode:'bot',bot:bot.id,side:'white'});const started=performance.now();g=await h.api('move',{id:g.id,revision:g.revision,uci:'e2e4',defer:true});assert.equal(g.history.length,1);assert.equal(g.pending,true);g=await ready(g.id);assert.equal(g.history.length,2);assert.ok(g.flow_timing.wait_ms>=1000&&g.flow_timing.wait_ms<=2000);assert.ok(performance.now()-started>=1000);timings.push({bot:bot.id,wait:g.flow_timing.wait_ms,elapsed:performance.now()-started});await finish(g);}
 let g=await h.api('start',{mode:'bot',bot:0,side:'white',base:60});g=await h.api('move',{id:g.id,revision:g.revision,uci:'e2e4',defer:true});const white=g.clock.white,black=g.clock.black;await pause(300);const during=await h.api('state?id='+g.id);assert.equal(during.pending,true);assert.equal(during.clock.white,white);assert.ok(during.clock.black<black);g=await ready(g.id);assert.ok(g.flow_timing.wait_ms>=1000);await finish(g);
 g=await h.api('start',{mode:'bot',bot:0,side:'white'});await page.evaluate(async g=>{await savePrefs({pack:'metal',flowMotion:'instant'});show(g);await mainMotion.wait();wake();await ContextResonance.preload(pref.pack,ac);window.rhythmAudio=[];addEventListener('resonance:play',e=>{if(e.detail.scope==='game')rhythmAudio.push({...e.detail,time:performance.now()});});},g);
 await page.evaluate(()=>sendMove('e2e4'));await page.waitForFunction(()=>game.history.length===2&&!game.pending);await page.evaluate(()=>mainMotion.wait());const audio=await page.evaluate(()=>rhythmAudio);assert.equal(audio.length,2);assert.ok(audio[1].when>=audio[0].when+audio[0].duration);assert.ok(audio[0].file.endsWith('-move-self.wav'));assert.ok(audio[1].file.endsWith('-move-opponent.wav'));
 const inputAt=performance.now();await page.evaluate(()=>sendMove(game.legal[0]));assert.ok(performance.now()-inputAt<1000);assert.equal(await page.evaluate(()=>game.history.length),3);await page.evaluate(()=>mainMotion.wait());const rapid=await page.evaluate(()=>rhythmAudio);assert.equal(rapid.length,3);assert.ok(rapid[2].when>=rapid[1].when+rapid[1].duration,'Fast human reply must queue audio without delaying the chess move');await finish(g);
 pass('Os32 bots aguardam1–2 segundos mesmo com preferência antiga; relógio desconta só do bot, áudio não se sobrepõe e o jogador pode responder imediatamente');

 const imported=await h.api('mind',{cmd:'import',pgn:'1. e4 d5 2. exd5 Qxd5 *'}),review=await h.api('state?id='+imported.id);
 await page.evaluate(g=>MindReview.open(g,0),review);
 for(const pack of ['standard','metal','marble']){
  await page.evaluate(async pack=>{await savePrefs({pack,mute:false,flowReviewSound:true,disabled:[]});wake();await ContextResonance.preload(pack,ac);MindReview.jumpTo(0);await MindReview.waitForMotion();window.reviewAudio=[];window.reviewListener=e=>{if(e.detail.scope==='review')reviewAudio.push(e.detail);};addEventListener('resonance:play',reviewListener);},pack);
  for(let i=0;i<4;i++)await page.evaluate(async()=>{MindReview.step(1);await MindReview.waitForMotion();});
  await page.evaluate(async()=>{MindReview.jumpTo(1);await MindReview.waitForMotion();MindReview.jumpTo(3);await MindReview.waitForMotion();});
  const heard=await page.evaluate(()=>{removeEventListener('resonance:play',reviewListener);return reviewAudio;});assert.deepEqual(heard.map(e=>e.file),['move-self','move-opponent','capture','capture','move-self','capture'].map(s=>'sound-'+pack+'-'+s+'.wav'));assert.ok(heard.every(e=>e.channel==='reviewVolume'));
 }
 a=await h.api('tactic/start',{mode:'rated',theme:'mateIn1',band:'easy'});a=await command('move',a,{uci:await wrong(a)});const replayRating=a.ratingAfter,replayPrefix=[...a.done];
 await page.evaluate(async a=>{MindReview.stop();displayAttempt(a);wake();await ContextResonance.preload(pref.pack,ac);window.coachReplaySounds=[];window.coachReplayListen=e=>{if(e.detail.scope==='review')coachReplaySounds.push(e.detail);};addEventListener('resonance:play',coachReplayListen);},a);
 for(let i=0;i<2;i++){
  await page.click('[data-coach-show]');await page.waitForFunction(()=>PuzzleCoach.active&&PuzzleCoach.demonstration.index===0&&!PuzzleCoach.demonstration.advancing&&!document.querySelector('#puzzleCoachBoard').classList.contains('flowPresenting'));
  await page.click('[data-coach-exit]');await page.waitForFunction(()=>PuzzleCoach.demonstration.index===1&&!PuzzleCoach.demonstration.advancing&&!document.querySelector('#puzzleCoachBoard').classList.contains('flowPresenting'));
  assert.equal(await page.evaluate(()=>coachReplaySounds.length),i+1,'Reopening the same guide must play the move again');await page.keyboard.press('Escape');await page.waitForFunction(()=>!PuzzleCoach.active);
 }
 const replaySounds=await page.evaluate(()=>{removeEventListener('resonance:play',coachReplayListen);return coachReplaySounds;});assert.equal(replaySounds[0].file,replaySounds[1].file);
 const resumed=await h.api('tactic/state',{});assert.equal(resumed.token,a.token);assert.equal(resumed.ratingAfter,replayRating);assert.deepEqual(resumed.done,replayPrefix);
 const saved=await h.api('state?id='+imported.id);assert.deepEqual(saved.history,review.history);assert.deepEqual(errors,[]);
 pass('Revisão reproduz os três pacotes e reabrir a mesma demonstração mantém o som, sem alterar histórico, progresso ou rating');
 await receipt('audio-rhythm-rating.json',{status:'passed',checks,errors,timings,physicalListeningTested:false,personalProfileUsed:false});
}finally{bank.close();await h.close();}
