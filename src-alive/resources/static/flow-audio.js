"use strict";
// Only the nine supplied game effects. No procedural alerts or replacement sounds.
const ContextResonance = (() => {
  const contexts=new WeakMap();let current=null;
  const labels={standard:'Padrão',metal:'Metal',marble:'Mármore',silent:'Silencioso'};
  const recorded=new Set(['standard','metal','marble']),encoded=new Map(),bundles=new Map();
  const clips=['move-self','move-opponent','move-check','capture','castle','promote','premove','game-start','game-end'],packs=Object.keys(labels);
  const normalizePack=pack=>recorded.has(pack)||pack==='silent'?pack:'standard';
  function eventFor(name,actor='self'){
    if(name==='move'||name==='pawn')return actor==='opponent'?'opponent':'move';
    return ({passant:'capture',captureCheck:'check',mate:'end',win:'end',loss:'end',draw:'end'})[name]||(Object.hasOwn(sounds,name)?name:null);
  }
  function fileFor(name,pack,actor='self'){
    pack=normalizePack(pack);if(!recorded.has(pack))return null;
    const clip=({move:'move-self',opponent:'move-opponent',check:'move-check',capture:'capture',castle:'castle',promo:'promote',premove:'premove',start:'game-start',end:'game-end'})[eventFor(name,actor)];
    return clip?'sound-'+pack+'-'+clip+'.wav':null;
  }
  function bytes(file){
    if(!encoded.has(file)){
      const pack=/^sound-(standard|metal|marble)-/.exec(file)?.[1];if(!pack)return Promise.reject(Error('Pacote sonoro inválido.'));
      if(!bundles.has(pack))bundles.set(pack,fetch('/static/sound-pack-'+pack+'.json').then(r=>{if(r.status!==200)throw Error('Não foi possível carregar o pacote sonoro.');return r.json();}).then(b=>{if(b.schema!==1||b.pack!==pack||b.format!=='wav-f32le'||!b.files||Object.keys(b.files).length!==9)throw Error('Pacote sonoro incompleto.');return b;}).catch(e=>{bundles.delete(pack);throw e;}));
      encoded.set(file,bundles.get(pack).then(b=>{const value=b.files[file];if(typeof value!=='string'||value.length>2000000)throw Error('Arquivo de áudio inválido.');const raw=atob(value),data=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)data[i]=raw.charCodeAt(i);return data.buffer;}).catch(e=>{encoded.delete(file);throw e;}));
    }
    return encoded.get(file);
  }
  function pcm(context,bytes){
    const data=new DataView(bytes),text=(at,n)=>String.fromCharCode(...new Uint8Array(bytes,at,n));
    if(bytes.byteLength<44||text(0,4)!=='RIFF'||text(8,4)!=='WAVE')throw Error('Arquivo PCM inválido.');
    const end=data.getUint32(4,true)+8;if(end>bytes.byteLength)throw Error('Arquivo PCM incompleto.');
    let format=null,audio=null;
    for(let at=12;at+8<=end;){const size=data.getUint32(at+4,true),start=at+8;if(start+size>end)throw Error('Bloco PCM incompleto.');const kind=text(at,4);
      if(kind==='fmt '){if(size<16)throw Error('Formato PCM incompleto.');let tag=data.getUint16(start,true);if(tag===65534&&size>=40)tag=data.getUint32(start+24,true);format={tag,channels:data.getUint16(start+2,true),rate:data.getUint32(start+4,true),align:data.getUint16(start+12,true),bits:data.getUint16(start+14,true)};}
      if(kind==='data')audio={start,size};at=start+size+(size%2);
    }
    if(!format||!audio||format.tag!==3||format.bits!==32||format.channels<1||format.channels>8||format.rate<8000||format.rate>192000||format.align!==format.channels*4||audio.size%format.align)throw Error('Formato PCM não suportado.');
    const frames=audio.size/format.align;if(!frames||frames>format.rate*10)throw Error('Duração PCM inválida.');
    const buffer=context.createBuffer(format.channels,frames,format.rate);
    for(let c=0;c<format.channels;c++){const channel=buffer.getChannelData(c);for(let i=0;i<frames;i++){const value=data.getFloat32(audio.start+i*format.align+c*4,true);if(!Number.isFinite(value))throw Error('Amostra PCM inválida.');channel[i]=value;}}
    return buffer;
  }
  function load(context,file){
    const s=state(context),key='file:'+file;
    if(s.buffers.has(key))return Promise.resolve(s.buffers.get(key));
    if(!s.loading.has(file))s.loading.set(file,bytes(file).then(b=>pcm(context,b)).then(b=>{s.buffers.set(key,b);return b;}).finally(()=>s.loading.delete(file)));
    return s.loading.get(file);
  }
  function preload(pack,context=ac){
    if(!recorded.has(pack))return Promise.resolve([]);
    return Promise.all(clips.map(clip=>{const file='sound-'+pack+'-'+clip+'.wav';return context?load(context,file):bytes(file);}));
  }

  function state(context){let s=contexts.get(context);if(!s){const limiter=context.createDynamicsCompressor();limiter.threshold.value=-8;limiter.knee.value=8;limiter.ratio.value=12;limiter.attack.value=.002;limiter.release.value=.08;limiter.connect(context.destination);s={context,limiter,buffers:new Map(),loading:new Map(),voices:new Set(),nextByScope:new Map(),generation:0,scopeGeneration:new Map(),lastPlayed:null,lastError:null};contexts.set(context,s);}return s;}
  function buffer(context,name,pack,actor='self'){const file=fileFor(name,pack,actor);return file?state(context).buffers.get('file:'+file)||null:null;}
  function channel(name,o){return o.audioReview?'reviewVolume':name==='capture'?'capturesVolume':['start','end'].includes(name)?'resultVolume':'movesVolume';}
  function play(name,o=pref,context=ac){
    const pack=normalizePack(o.pack),event=eventFor(name,o.audioActor),file=fileFor(name,pack,o.audioActor);
    if(!context||o.mute||pack==='silent'||quiet5()||!event||!file||o.disabled?.includes(event))return false;
    const bus=channel(event,o),volume=Math.max(0,Math.min(1,(+o.volume||0)*(+(o[bus]??o.movesVolume??80)||0)/10000));if(!volume)return false;
    const s=state(context);current=s;const scope=o.audioScope||'game';
    if(!buffer(context,name,pack,o.audioActor)){
      const generation=s.generation,scopeGeneration=s.scopeGeneration.get(scope)||0;
      return preload(pack,context).then(()=>generation===s.generation&&scopeGeneration===(s.scopeGeneration.get(scope)||0)?play(name,o,context):false).catch(e=>{s.lastError=e.message;return false;});
    }
    if(s.voices.size>=8){if(scope==='game')return false;const oldest=[...s.voices].find(v=>v.cclAudioScope===scope)||[...s.voices].find(v=>v.cclAudioScope==='preview');if(!oldest)return false;s.voices.delete(oldest);oldest.stop();}
    const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer(context,name,pack,o.audioActor);source.connect(gain);gain.connect(s.limiter);gain.gain.value=volume*.58;source.cclAudioScope=scope;
    // Queue audio only: a fast human reply or premove must not overlap the
    // preceding clip. The chess move and the backend clock remain immediate.
    const when=scope==='game'?Math.max(context.currentTime,s.nextByScope.get(scope)||0):context.currentTime;
    if(scope==='game')s.nextByScope.set(scope,when+source.buffer.duration);
    source.onended=()=>{s.voices.delete(source);source.disconnect();gain.disconnect();};s.voices.add(source);source.start(when);
    s.lastPlayed={pack,event,file,scope,when,duration:source.buffer.duration,channel:bus,gain:gain.gain.value};dispatchEvent(new CustomEvent('resonance:play',{detail:{...s.lastPlayed}}));return true;
  }
  function cancel(scope=null){
    if(!current)return;
    for(const voice of [...current.voices])if(!scope||voice.cclAudioScope===scope){try{voice.stop();}catch(_){}current.voices.delete(voice);}
    if(scope){current.nextByScope.delete(scope);current.scopeGeneration.set(scope,(current.scopeGeneration.get(scope)||0)+1);}else{current.nextByScope.clear();current.generation++;}
  }
  addEventListener('flow:cancel',e=>{if(e.detail.board==='flowPreview')cancel('preview');else if(e.detail.board==='chessboard'){cancel('game');cancel('review');}else cancel('review');});addEventListener('pagehide',()=>cancel());
  preload(pref.pack,null).catch(()=>{});
  for(const event of ['pointerdown','keydown'])addEventListener(event,()=>{if(ac)preload(pref.pack,ac).catch(()=>{});},{passive:true});
  document.addEventListener('input',e=>{if(e.target.matches('[data-pref="pack"],[data-quick="pack"]')){cancel();preload(e.target.value,ac).catch(()=>{});}});
  const priorApply=applyPrefs;let audioPreferences;
  applyPrefs=function(...args){const result=priorApply(...args),key=JSON.stringify(['pack','mute','disabled','volume','movesVolume','capturesVolume','reviewVolume','resultVolume'].map(k=>pref[k]));if(key!==audioPreferences){audioPreferences=key;cancel();preload(pref.pack,ac).catch(()=>{});}return result;};
  return {packs,labels,preload,fileFor,buffer,play,cancel,isRecorded:pack=>recorded.has(normalizePack(pack)),diagnostics(){return current?{buffers:current.buffers.size,voices:current.voices.size,state:current.context.state,loading:current.loading.size,lastPlayed:current.lastPlayed,lastError:current.lastError}:{buffers:0,voices:0,state:'uninitialized',loading:0,lastPlayed:null,lastError:null};}};
})();
tone=function(name,options=pref){return ContextResonance.play(name,options);};
moveSound=function(m,o=pref){if(!m)return;const san=m.san||'',turn=m.fen?.split(' ')[1],mover=turn==='b'?'white':turn==='w'?'black':null,player=o.audioSide||(game?.local?(flipped?'black':'white'):game?.side)||'white';tone(san.includes('#')?'end':san.includes('=')?'promo':san.startsWith('O-')?'castle':m.passant?'capture':san.includes('+')?'check':san.includes('x')?'capture':'move',{...o,audioActor:mover&&mover!==player?'opponent':'self'});};
