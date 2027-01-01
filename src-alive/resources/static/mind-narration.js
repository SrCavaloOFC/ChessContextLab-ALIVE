"use strict";
// Offline PCM and native UTF-16 word boundaries share the Web Audio clock.
const MindNarration=(()=>{
  const q=s=>document.querySelector(s),call=d=>api('mind',d),state=()=>MindReview.state;
  let context,clip=null,generation=0,cinema=false,cinemaGeneration=0,demoGeneration=0,advancing=false,frame=0,waitTimer,resolveWait;
  let voices=[],voiceRequest,speechQueue=Promise.resolve();
  const safe=f=>(...args)=>Promise.resolve().then(()=>f(...args)).catch(e=>message(e.message));
  function audio(){
    if(!context)context=new AudioContext();
    // Called directly by a click handler, before requests can consume activation.
    if(context.state==='suspended')context.resume().catch(e=>message(e.message));
    return context;
  }
  function status(text){const el=q('#mindNarrationStatus')||q('#mcNarrationStatus');if(el)el.textContent=text;}
  function clearVisual(){cancelAnimationFrame(frame);document.querySelectorAll('.mindVoiceSquare').forEach(node=>node.classList.remove('mindVoiceSquare'));q('#mindAvatar')?.classList.remove('speaking');q('#mindPause')?.setAttribute('aria-pressed','false');if(q('#mindPause'))q('#mindPause').textContent='Pausar voz';}
  function stopClip(){
    generation++;const old=clip;clip=null;
    if(old){old.source.onended=null;try{old.source.stop()}catch{}old.source.disconnect();old.gain.disconnect();old.resolve(false);}
    clearVisual();if(q('#mindNarrationTranscript'))q('#mindNarrationTranscript').textContent='';
  }
  function stopCinema(){
    cinema=false;cinemaGeneration++;clearTimeout(waitTimer);resolveWait?.();resolveWait=null;
    q('#mindCinema')?.setAttribute('aria-pressed','false');
  }
  function stop(){demoGeneration++;stopCinema();stopClip();status('Narração parada.');}
  function position(){return clip?Math.min(clip.buffer.duration,clip.offset+(clip.paused?0:context.currentTime-clip.started)):0;}
  function highlight(){
    if(!clip)return;const t=position();let active=-1;
    for(let n=0;n<clip.info.words.length;n++){if(clip.info.words[n].seconds<=t)active=n;else break;}
    if(active!==clip.word){q('#mindNarrationTranscript mark')?.replaceWith(...q('#mindNarrationTranscript mark').childNodes);const word=clip.info.words[active],el=q('#mindNarrationTranscript');
      if(el&&word){el.replaceChildren(document.createTextNode(clip.info.text.slice(0,word.start)));const mark=document.createElement('mark');mark.textContent=clip.info.text.slice(word.start,word.start+word.length);el.append(mark,document.createTextNode(clip.info.text.slice(word.start+word.length)));}
      document.querySelectorAll('.mindVoiceSquare').forEach(node=>node.classList.remove('mindVoiceSquare'));const square=word?.text.match(/\b([a-h][1-8])\b/)?.[1];if(square)q('#mindBoard [data-sq="'+square+'"]')?.classList.add('mindVoiceSquare');clip.word=active;
    }
    if(!clip.paused)frame=requestAnimationFrame(highlight);
  }
  function startSource(current){
    current.source=context.createBufferSource();current.source.buffer=current.buffer;current.source.connect(current.gain);current.started=context.currentTime;
    current.source.onended=()=>{if(clip!==current||current.paused)return;clip=null;current.source.disconnect();current.gain.disconnect();clearVisual();status('Narração concluída.');current.resolve(true);};
    current.source.start(0,current.offset);q('#mindAvatar')?.classList.add('speaking');frame=requestAnimationFrame(highlight);
  }
  async function play(info,buffer,ticket,destination){
    if(ticket!==generation)return false;
    const gain=context.createGain();gain.gain.value=Number(state().prefs.volume??.8);gain.connect(destination||context.destination);
    if(q('#mindNarrationTranscript'))q('#mindNarrationTranscript').textContent=info.text;
    status('Lendo com '+info.voice.name+'.');
    return new Promise(resolve=>{const current={info,buffer,gain,source:null,offset:0,started:0,paused:false,resolve,word:-1};clip=current;startSource(current);});
  }
  function settings(){const s=state(),coach=s.catalogue.find(c=>c.id===s.coach);return {voice:coach?.voice||s.prefs.voice||'',rate:Number(coach?.rate||s.prefs.rate||1)};}
  function prepare(data,valid=()=>true){
    const payload={...settings(),...data};
    const pending=speechQueue.then(async()=>{
      if(!valid())return null;
      const info=await call(payload);
      if(!valid())return null;
      const response=await fetch(info.audio_url);
      if(!response.ok){const error=await response.json();throw Error(error.error||'Não foi possível carregar a voz.');}
      const buffer=await audio().decodeAudioData(await response.arrayBuffer());return {info,buffer};
    });
    // A cancelled playback may still have an in-flight native synthesis. Wait
    // for that response before submitting the next clip; skip stale queued work.
    speechQueue=pending.catch(()=>{});return pending;
  }
  function request(mode){const s=state(),c=MindReview.classificationContext(),qualityVisible=c.prefs.classificationsSide!=='selected'||c.entry?.mover===(c.prefs.classificationPlayer||'white');if(c.kind==='variant'||!qualityVisible){const e=c.entry;return {cmd:'speechPreview',text:mode==='question'?(e?.explanation?.question||'O que mudou nesta posição?'):e?MindReview.pronounce(e.san)+'. '+(q('#mindSpeech')?.textContent||e.explanation.text):'Analisando este lance.'};}return {cmd:'speech',id:s.g.id,ply:s.index,coach:s.coach,level:s.detail,mode};}
  async function read(data,destination){
    audio();stopClip();window.speechSynthesis?.cancel();const ticket=generation;
    status('Preparando voz local…');
    try{const prepared=await prepare(data,()=>ticket===generation);return prepared?await play(prepared.info,prepared.buffer,ticket,destination):false;}
    catch(error){if(ticket===generation){status(error.message);throw error;}return false;}
  }
  async function speak(){
    audio();stopCinema();const s=state();if(!MindReview.currentEntry||s.prefs.coach===false)return false;
    const masked=q('#mindWorkspace')?.dataset.masked==='true';
    // The visible prompt is the source when Socratic evidence is still masked.
    const mode=masked?'question':'comment';return read(request(mode));
  }
  function pause(){
    if(!clip)return;const current=clip;
    if(current.paused){current.paused=false;startSource(current);status('Narração retomada.');}
    else{current.offset=position();current.paused=true;current.source.onended=null;current.source.stop();current.source.disconnect();cancelAnimationFrame(frame);q('#mindAvatar')?.classList.remove('speaking');status('Narração pausada.');}
    const button=q('#mindPause');if(button){button.textContent=current.paused?'Retomar voz':'Pausar voz';button.setAttribute('aria-pressed',String(current.paused));}
  }
  function wait(ms){return new Promise(resolve=>{resolveWait=resolve;waitTimer=setTimeout(()=>{resolveWait=null;resolve();},ms);});}
  async function startCinema(){
    if(MindReview.classificationContext().kind==='variant'){status('Use os botões da variante para avançar no seu ritmo.');return;}
    audio();if(cinema){stop();return;}stopClip();cinema=true;const run=++cinemaGeneration;q('#mindCinema')?.setAttribute('aria-pressed','true');
    try{
      while(cinema&&run===cinemaGeneration&&q('#mindWorkspace')){
        await MindReview.waitForMotion();
        if(!cinema||run!==cinemaGeneration||!q('#mindWorkspace'))break;
        const s=state(),at=s.index,id=s.g.id,e=s.r?.entries.find(e=>e.ply===at);
        if(!e){status('Aguardando a análise desta posição.');stopCinema();break;}
        if(s.prefs.narrate&&s.prefs.coach!==false){
          const mode=q('#mindWorkspace')?.dataset.masked==='true'?'question':'comment';
          if(!await read(request(mode)))break;
        }else await wait(Math.max(1000,Number(s.prefs.cinemaDelay)||3500));
        if(!cinema||run!==cinemaGeneration||state().g.id!==id||state().index!==at)break;
        const next=MindReview.nextIndex(1);if(next===at)break;
        advancing=true;try{MindReview.jumpTo(next);}finally{advancing=false;}
        // Let the board and transcript render before beginning the next clip.
        await MindReview.waitForMotion();
      }
    }catch(error){message(error.message);}finally{if(run===cinemaGeneration)stopCinema();}
  }
  async function demonstrate(){
    audio();stop();const run=++demoGeneration,original=MindReview.demonstration;
    if(!original)return;const game=state().g.id,ply=state().index;
    const button=q('#mindDemoNarrate');if(button)button.textContent='Parar demonstração narrada';
    try{
      const start=original.index===original.positions.length-1?1:original.index+1;
      for(let n=start;n<original.positions.length&&run===demoGeneration;n++){
        if(!q('#mindWorkspace')||state().g.id!==game||state().index!==ply||MindReview.demonstration?.line!==original.line)break;
        MindReview.demoTo(n,true);await MindReview.waitForMotion();
        if(run!==demoGeneration||!q('#mindWorkspace'))break;
        if(!await read({...request('move'),line:original.line,step:n}))break;
      }
    }catch(error){message(error.message);}finally{if(button?.isConnected)button.textContent='Narrar demonstração';}
  }
  function demoControls(){
    const next=q('#mindDemoNext');if(!next||q('#mindDemoNarrate'))return;
    const button=document.createElement('button');button.id='mindDemoNarrate';button.textContent='Narrar demonstração';next.after(button);
    button.onclick=()=>{audio();if(button.textContent.startsWith('Parar')){stop();button.textContent='Narrar demonstração';}else demonstrate();};
  }
  async function getVoices(){
    if(!voiceRequest)voiceRequest=call({cmd:'speechVoices'}).then(d=>voices=d.voices).catch(error=>{voiceRequest=null;throw error;});
    return voiceRequest;
  }
  async function fillVoices(select,selected){
    const available=await getVoices();if(!select.isConnected)return;
    select.replaceChildren(new Option('Voz nativa do Windows (padrão)',''));
    for(const voice of available)select.add(new Option(voice.name+' · '+voice.language,'sapi:'+voice.id));
    if(selected&&![...select.options].some(o=>o.value===selected))select.add(new Option('Voz anterior indisponível; escolha uma voz instalada',selected));
    select.value=selected||'';
    select.disabled=available.length===0;
  }
  function controls(){
    if(!q('#mindWorkspace')||q('#mindNarrationStatus'))return;
    const area=document.createElement('div');area.className='mindNarration';area.innerHTML='<p id="mindNarrationStatus" role="status"></p><p id="mindNarrationTranscript" aria-label="Texto da narração" aria-live="off"></p>';
    q('#mindCoachCard').append(area);
    q('#mindSpeak').onclick=()=>{audio();speak().catch(e=>message(e.message));};
    q('#mindPause').onclick=pause;q('#mindPause').setAttribute('aria-pressed','false');q('#mindStopVoice').onclick=stop;
    q('#mindCinema').onclick=()=>{audio();startCinema();};
    safe(()=>fillVoices(q('#mindVoiceSelect'),state().prefs.voice))();
    q('#mindVoiceSelect').addEventListener('change',stop);q('#mindRate').addEventListener('change',stop);
    q('#mindVolume').addEventListener('input',event=>{if(clip)clip.gain.gain.value=+event.target.value;});
    for(const selector of ['#mindCoach','#mindLevel','#mindFilter','[data-mhide="coach"]'])q(selector)?.addEventListener('change',()=>{if(selector!=='#mindFilter'||q('#mindFilter').value!=='narrated')stop();});
  }
  function trainers(){const select=q('#mcVoice');if(!select)return;safe(()=>fillVoices(select,select.value))();const button=document.createElement('button');button.type='button';button.id='mcVoicePreview';button.textContent='Ouvir amostra da voz';select.parentElement.after(button);
    const output=document.createElement('p');output.id='mcNarrationStatus';output.setAttribute('role','status');button.after(output);
    button.onclick=()=>{audio();stopCinema();read({cmd:'speechPreview',text:q('#mcIntro')?.value||'Observe a posição. O cavalo salta para f3.' ,voice:select.value,rate:+q('#mcRate').value}).catch(e=>message(e.message));};
  }
  window.addEventListener('mind:demonstrate',demoControls);window.addEventListener('mind:open',controls);window.addEventListener('mind:trainers',trainers);
  window.addEventListener('mind:voice-stop',()=>{if(!advancing)stop();});window.addEventListener('mind:navigate',()=>{if(!advancing)stop();});window.addEventListener('mind:stop',stop);window.addEventListener('pagehide',stop);
  return {activate:audio,speak,pause,stop,stopCinema,startCinema,getVoices,prepare,read,get advancing(){return advancing;},get playback(){return {playing:!!clip&&!clip.paused,paused:!!clip?.paused,position:position(),cinema,text:clip?.info.text||'',duration:clip?.buffer.duration||0};}};
})();
