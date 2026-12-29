"use strict";
// Playback PCM files are decoded copies of the supplied MP3 files. Earlier procedural packs remain
// available. Files are served locally and decoded once per audio context.
Object.assign(sounds,{pawn:['Peão',180],opponent:['Lance do adversário',190,225],premove:['Lance antecipado (premove)',190,225],end:['Fim da partida',...sounds.win.slice(1)],captureCheck:['Captura com xeque',175,530],review:['Navegação da revisão',230],interface:['Interface',300]});
const ContextResonance = (()=>{
  const contexts=new WeakMap();let current=null;
  const labels={standard:'Padrão',metal:'Metal',marble:'Mármore',original:'Context Original',classic:'Clássico',wood:'Madeira',tournament:'Competitivo',digital:'Moderno',minimal:'Minimalista',silent:'Silencioso'};
  const recorded=new Set(['standard','metal','marble']),encoded=new Map(),bundles=new Map();
  const clips=['move-self','move-opponent','move-check','capture','castle','promote','premove','game-start','game-end'];
  const packs=Object.keys(labels);
  function fileFor(name,pack,actor='self'){
    if(!recorded.has(pack))return null;
    const clip=['move','pawn'].includes(name)?(actor==='opponent'?'move-opponent':'move-self'):({opponent:'move-opponent',premove:'premove',capture:'capture',passant:'capture',captureCheck:'move-check',check:'move-check',castle:'castle',promo:'promote',start:'game-start',end:'game-end',mate:'game-end',win:'game-end',loss:'game-end',draw:'game-end',review:'move-self',interface:'move-self'})[name];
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
  function samples(name,pack,rate){
    const strike=['move','pawn','capture','captureCheck','castle','passant','illegal','review','interface'].includes(name);
    const capture=['capture','captureCheck','passant'].includes(name),dry=['minimal','tournament'].includes(pack);
    const length=strike?(capture?.17:.115):['mate','win','loss','draw','champion'].includes(name)?.46:.27;
    const n=Math.ceil(rate*length),data=new Float32Array(n),base=pack==='wood'?145:pack==='digital'?340:205;
    let seed=1729+name.length*97;
    const notes=(sounds[name]||sounds.move).slice(1);
    for(let i=0;i<n;i++){
      const t=i/rate,attack=Math.min(1,t/.0018),release=Math.min(1,(length-t)/.015);
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=(seed/4294967296)*2-1;
      let value=0;
      if(strike){const decay=dry?48:pack==='wood'?28:34,frequency=base*(capture?.78:name==='pawn'?1.15:1);
        value=(.54*Math.sin(2*Math.PI*frequency*t)*Math.exp(-decay*t)+.22*Math.sin(2*Math.PI*frequency*2.63*t)*Math.exp(-decay*1.7*t)+noise*.11*Math.exp(-100*t));
        if(name==='castle')value+=.16*Math.sin(2*Math.PI*frequency*1.35*t)*Math.exp(-Math.abs(t-.035)*80);
        if(name==='captureCheck')value+=.13*Math.sin(2*Math.PI*530*t)*Math.exp(-Math.abs(t-.085)*32);
      }else for(let j=0;j<Math.min(notes.length,dry?2:4);j++){
        const at=t-j*.047;if(at>=0)value+=.22*Math.sin(2*Math.PI*notes[j]*(pack==='digital'?1.1:.82)*at)*Math.exp(-12*at)/(1+j*.3);
      }
      data[i]=Math.max(-.92,Math.min(.92,value*attack*release*(dry?.75:1)));
    }
    return data;
  }
  function state(context){let s=contexts.get(context);if(!s){const limiter=context.createDynamicsCompressor();limiter.threshold.value=-8;limiter.knee.value=8;limiter.ratio.value=12;limiter.attack.value=.002;limiter.release.value=.08;limiter.connect(context.destination);s={context,limiter,buffers:new Map(),loading:new Map(),voices:new Set(),nextByScope:new Map(),generation:0,scopeGeneration:new Map(),lastPlayed:null,lastError:null};contexts.set(context,s);}return s;}
  function buffer(context,name,pack,actor='self'){const s=state(context);if(recorded.has(pack)){const file=fileFor(name,pack,actor);return file?s.buffers.get('file:'+file)||null:null;}const key=pack+':'+name;let b=s.buffers.get(key);if(!b){const data=samples(name,pack,context.sampleRate);b=context.createBuffer(1,data.length,context.sampleRate);b.copyToChannel(data,0);s.buffers.set(key,b);if(s.buffers.size>192)s.buffers.delete(s.buffers.keys().next().value);}return b;}
  function channel(name){return ['capture','captureCheck','passant'].includes(name)?'capturesVolume':name==='review'?'reviewVolume':name==='interface'?'interfaceVolume':['move','pawn','opponent','premove','castle','promo','check','mate','illegal'].includes(name)?'movesVolume':name==='low'?'clockVolume':['end','win','loss','draw','champion'].includes(name)?'resultVolume':['right','wrong','daily'].includes(name)?'puzzleVolume':'alertVolume';}
  function play(name,o=pref,context=ac){
    if(!context||o.mute||o.pack==='silent'||quiet5()||!sounds[name])return false;
    const file=fileFor(name,o.pack,o.audioActor),control=file?.includes('move-opponent')?'opponent':file?.includes('move-self')&&['move','pawn'].includes(name)?'move':file?.includes('move-check')?'check':file&&name==='passant'?'capture':name;
    if(o.disabled?.includes(name)&&!(recorded.has(o.pack)&&name==='move'&&control==='opponent')||o.disabled?.includes(control))return false;
    // The supplied archives cover game events. Clock, exercise and achievement
    // alerts keep their existing independently configurable Original sounds.
    if(recorded.has(o.pack)&&!file)return legacyContextTone(name,{...o,pack:'original',flowUnique:true});
    if(!recorded.has(o.pack)&&['opponent','premove','end'].includes(name))return play(name==='end'?'win':'move',o,context);
    const volume=Math.max(0,Math.min(1,(+o.volume||0)*(+(o[channel(name)]??o.movesVolume??80)||0)/10000));if(!volume)return false;
    const s=state(context);current=s;
    const scope=o.audioScope||'game';
    if(file&&!buffer(context,name,o.pack,o.audioActor)){
      const generation=s.generation,scopeGeneration=s.scopeGeneration.get(scope)||0;
      return preload(o.pack,context).then(()=>generation===s.generation&&scopeGeneration===(s.scopeGeneration.get(scope)||0)?play(name,o,context):false).catch(e=>{s.lastError=e.message;return false;});
    }
    if(s.voices.size>=8){const oldest=[...s.voices].find(v=>v.cclAudioScope===scope)||[...s.voices].find(v=>v.cclAudioScope==='preview');if(!oldest)return false;s.voices.delete(oldest);oldest.stop();}
    const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer(context,name,o.pack,o.audioActor);source.connect(gain);gain.connect(s.limiter);gain.gain.value=volume*.58;
    source.cclAudioScope=scope;
    const when=file?context.currentTime:Math.max(context.currentTime,Math.min(s.nextByScope.get(scope)||0,context.currentTime+.2));if(!file)s.nextByScope.set(scope,when+.025);
    source.onended=()=>{s.voices.delete(source);source.disconnect();gain.disconnect();};s.voices.add(source);source.start(when);
    s.lastPlayed={pack:o.pack,event:name,file,scope,when,channel:channel(name),gain:gain.gain.value};dispatchEvent(new CustomEvent('resonance:play',{detail:{...s.lastPlayed}}));return true;
  }
  function cancel(scope=null){
    const stop=voices=>{for(const voice of [...voices])if(!scope||(voice.cclAudioScope||'game')===scope){try{voice.stop();}catch(_){}voices.delete(voice);}};
    if(current){stop(current.voices);if(scope){current.nextByScope.delete(scope);current.scopeGeneration.set(scope,(current.scopeGeneration.get(scope)||0)+1);}else{current.nextByScope.clear();current.generation++;}}
    const original=ac&&soundBus.get(ac);if(original)stop(original.voices);
  }
  addEventListener('flow:cancel',e=>cancel(e.detail.board==='flowPreview'?'preview':'game'));addEventListener('pagehide',()=>cancel());
  preload(pref.pack,null).catch(()=>{});
  for(const event of ['pointerdown','keydown'])addEventListener(event,()=>{if(ac)preload(pref.pack,ac).catch(()=>{});},{passive:true});
  document.addEventListener('input',e=>{if(e.target.matches('[data-pref="pack"],[data-quick="pack"]')){cancel(e.target.dataset.quick?'game':'preview');preload(e.target.value,ac).catch(()=>{});}});
  const priorApply=applyPrefs;let audioPreferences;
  applyPrefs=function(...args){const result=priorApply(...args),key=JSON.stringify(['pack','mute','disabled','volume','movesVolume','capturesVolume','reviewVolume','interfaceVolume','alertVolume','clockVolume','resultVolume','puzzleVolume'].map(k=>pref[k]));if(key!==audioPreferences){audioPreferences=key;cancel();preload(pref.pack,ac).catch(()=>{});}return result;};
  return {packs,labels,preload,fileFor,isRecorded:pack=>recorded.has(pack),samples,buffer,play,cancel,diagnostics(){return current?{buffers:current.buffers.size,voices:current.voices.size,state:current.context.state,loading:current.loading.size,lastPlayed:current.lastPlayed,lastError:current.lastError}: {buffers:0,voices:0,state:'uninitialized',loading:0,lastPlayed:null,lastError:null};}};
})();
const legacyContextTone=tone;
tone=function(name,options=pref){
  if(options.disabled?.includes(name)&&!(ContextResonance.isRecorded(options.pack)&&name==='move'&&options.audioActor==='opponent'))return false;
  if(options.pack==='original')return legacyContextTone(['pawn','opponent','premove'].includes(name)?'move':name==='captureCheck'?'check':name==='end'?'win':name,{...options,movesVolume:options[(['capture','captureCheck','passant'].includes(name)?'capturesVolume':'movesVolume')]??options.movesVolume,flowUnique:true});
  return ContextResonance.play(name,options);
};
moveSound=function(m,o=pref){if(!m)return;const san=m.san||'',turn=m.fen?.split(' ')[1],mover=turn==='b'?'white':turn==='w'?'black':null,player=o.audioSide||(game?.local?(flipped?'black':'white'):game?.side)||'white';tone(san.includes('#')?'mate':san.includes('=')?'promo':san.startsWith('O-')?'castle':m.passant?'passant':san.includes('x')?(san.includes('+')?'captureCheck':'capture'):san.includes('+')?'check':/^[a-h]/.test(san)?'pawn':'move',{...o,audioActor:mover&&mover!==player?'opponent':'self'});};
