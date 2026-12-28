"use strict";
// Original, locally synthesized recordings. No network, proprietary samples or
// device capture. Buffers are created once per event/pack/sample-rate and reused.
Object.assign(sounds,{pawn:['Peão',180],captureCheck:['Captura com xeque',175,530],review:['Navegação da revisão',230],interface:['Interface',300]});
const ContextResonance = (()=>{
  const contexts=new WeakMap();let current=null;
  const packs=['classic','wood','tournament','digital','minimal'];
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
  function state(context){let s=contexts.get(context);if(!s){const limiter=context.createDynamicsCompressor();limiter.threshold.value=-8;limiter.knee.value=8;limiter.ratio.value=12;limiter.attack.value=.002;limiter.release.value=.08;limiter.connect(context.destination);s={context,limiter,buffers:new Map(),voices:new Set(),nextByScope:new Map()};contexts.set(context,s);}return s;}
  function buffer(context,name,pack){const s=state(context),key=pack+':'+name;let b=s.buffers.get(key);if(!b){const data=samples(name,pack,context.sampleRate);b=context.createBuffer(1,data.length,context.sampleRate);b.copyToChannel(data,0);s.buffers.set(key,b);if(s.buffers.size>128)s.buffers.delete(s.buffers.keys().next().value);}return b;}
  function channel(name){return ['capture','captureCheck','passant'].includes(name)?'capturesVolume':name==='review'?'reviewVolume':name==='interface'?'interfaceVolume':['move','pawn','castle','promo','check','mate','illegal'].includes(name)?'movesVolume':name==='low'?'clockVolume':['win','loss','draw','champion'].includes(name)?'resultVolume':['right','wrong','daily'].includes(name)?'puzzleVolume':'alertVolume';}
  function play(name,o=pref,context=ac){
    if(!context||o.mute||o.pack==='silent'||quiet5()||o.disabled?.includes(name)||!sounds[name])return false;
    const volume=Math.max(0,Math.min(1,(+o.volume||0)*(+(o[channel(name)]??o.movesVolume??80)||0)/10000));if(!volume)return false;
    const s=state(context);current=s;
    const scope=o.audioScope||'game';
    if(s.voices.size>=8){const oldest=[...s.voices].find(v=>v.cclAudioScope===scope)||[...s.voices].find(v=>v.cclAudioScope==='preview');if(!oldest)return false;s.voices.delete(oldest);oldest.stop();}
    const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer(context,name,o.pack);source.connect(gain);gain.connect(s.limiter);gain.gain.value=volume*.58;
    source.cclAudioScope=scope;
    const when=Math.max(context.currentTime,Math.min(s.nextByScope.get(scope)||0,context.currentTime+.2));s.nextByScope.set(scope,when+.025);
    source.onended=()=>{s.voices.delete(source);source.disconnect();gain.disconnect();};s.voices.add(source);source.start(when);return true;
  }
  function cancel(scope=null){
    const stop=voices=>{for(const voice of [...voices])if(!scope||(voice.cclAudioScope||'game')===scope){try{voice.stop();}catch(_){}voices.delete(voice);}};
    if(current){stop(current.voices);if(scope)current.nextByScope.delete(scope);else current.nextByScope.clear();}
    const original=ac&&soundBus.get(ac);if(original)stop(original.voices);
  }
  addEventListener('flow:cancel',e=>cancel(e.detail.board==='flowPreview'?'preview':'game'));addEventListener('pagehide',()=>cancel());
  return {packs,samples,buffer,play,cancel,diagnostics(){return current?{buffers:current.buffers.size,voices:current.voices.size,state:current.context.state}: {buffers:0,voices:0,state:'uninitialized'};}};
})();
const legacyContextTone=tone;
tone=function(name,options=pref){
  if(options.pack==='original')return legacyContextTone(name==='pawn'?'move':name==='captureCheck'?'check':name,{...options,movesVolume:options[(['capture','captureCheck','passant'].includes(name)?'capturesVolume':'movesVolume')]??options.movesVolume,flowUnique:true});
  return ContextResonance.play(name,options);
};
moveSound=function(m){if(!m)return;const san=m.san||'';tone(san.includes('#')?'mate':san.includes('=')?'promo':san.startsWith('O-')?'castle':m.passant?'passant':san.includes('x')?(san.includes('+')?'captureCheck':'capture'):san.includes('+')?'check':/^[a-h]/.test(san)?'pawn':'move');};
