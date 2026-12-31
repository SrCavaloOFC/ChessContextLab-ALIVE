"use strict";
// One lifecycle for all boards. Logical positions can arrive faster than they
// are presented. Only completed, current-generation frames emit landing events.
const ContextMotionEngine = (() => {
  const boards = new Set();
  const profiles = {instant:0,competitive:110,classic:180,natural:220,smooth:285,cinematic:420};
  function duration(options=typeof pref==='undefined'?{}:pref){
    if(options.motion===false||options.motionStyle==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches)return 0;
    const n=profiles[options.flowMotion]??Number(options.speed??180);
    return Math.max(0,Math.min(500,Number.isFinite(n)?n:180,options.motionStyle==='reduced'?95:options.motionStyle==='min'?50:500));
  }
  function event(kind,detail){window.dispatchEvent(new CustomEvent('flow:'+kind,{detail}));}
  function character(o){return o.motion===false||['off','min','reduced'].includes(o.motionStyle)||matchMedia('(prefers-reduced-motion: reduce)').matches?'precise':['tactile','expressive'].includes(o.motionCharacter)?o.motionCharacter:'precise';}
  function parse(fen){return parseFen(fen);}
  class Surface {
    constructor({element,cells,piece,onFrame=()=>{},onIdle=()=>{},getDuration=()=>duration(),getOptions=()=>pref}){
      Object.assign(this,{element,cells,piece,onFrame,onIdle,getDuration,getOptions});this.accents=new Set();
      this.set={};this.tokens={};this.queue=[];this.animations=new Set();this.ghosts=new Set();this.drags=new WeakMap();this.generation=0;this.active=false;this.waiters=[];this.requested=null;this.current=null;boards.add(this);
      this.resize=new ResizeObserver(entries=>{const r=entries[0].contentRect,size=[r.width,r.height];if(this.size?.[0]>0&&size[0]>0&&(Math.abs(this.size[0]-size[0])>.5||Math.abs(this.size[1]-size[1])>.5)&&this.busy){const target=this.requested;this.cancel('resize');if(target)this.present([{...target,animate:false,sound:false}]);}this.size=size;});this.resize.observe(element);
    }
    get busy(){return this.active||this.queue.length>0;}
    wait(){return this.busy?new Promise(resolve=>this.waiters.push(resolve)):Promise.resolve();}
    settle(){if(this.busy)return;this.element.classList.remove('flowPresenting');for(const resolve of this.waiters.splice(0))resolve();this.onIdle();}
    cancel(reason='cancelled'){
      this.generation++;this.queue.length=0;this.active=false;this.drags=new WeakMap();
      for(const a of this.animations)a.cancel();this.animations.clear();
      for(const el of this.ghosts)el.remove();this.ghosts.clear();
      for(const [sq,el] of Object.entries(this.tokens)){el.style.transform='';el.classList.remove('drag');if(el.dataset.flowSymbol!==this.set[sq])this.glyph(el,this.set[sq]);}
      this.accents.clear();this.requested=this.current;event('cancel',{board:this.element.id,reason});this.settle();
    }
    dispose(){this.resize.disconnect();this.cancel('dispose');boards.delete(this);}
    glyph(el,symbol){refreshPieceSVG(el,this.piece(symbol));el.dataset.flowSymbol=symbol;}
    refreshAppearance(){this.syncStyle();for(const [sq,el]of Object.entries(this.tokens))this.glyph(el,this.set[sq]);}
    syncStyle(){const o=this.getOptions();BoardSkins.apply(this.element,o);const kind=this.getDuration()>0?character(o):'precise';if(this.element.dataset.flowCharacter!==kind){for(const a of this.accents)a.cancel();this.accents.clear();}this.element.dataset.flowCharacter=kind;this.element.dataset.flowShadows=String(o.shadows!==false);return kind;}
    accent(el,frames,options){if(!el||!options.duration)return Promise.resolve();const a=el.animate(frames,options);this.animations.add(a);this.accents.add(a);return a.finished.catch(()=>{}).finally(()=>{this.animations.delete(a);this.accents.delete(a);});}
    present(frames,{replace=false}={}){
      if(!frames.length)return this.wait();
      if(replace)this.cancel('replace');
      this.requested=frames.at(-1);this.queue.push(...frames);this.pump();return this.wait();
    }
    animate(el,frames,options){
      if(!options.duration)return Promise.resolve();
      const a=el.animate(frames,options);this.animations.add(a);
      return a.finished.catch(()=>{}).finally(()=>this.animations.delete(a));
    }
    holdDrag(el){
      this.syncStyle();el.getAnimations({subtree:true}).forEach(a=>a.cancel());
      this.drags.set(el,{});el.classList.add('drag');
    }
    returnDrag(el,ticket=this.drags.get(el)){
      // A rejected request may finish after navigation or a newer drag. Only
      // release its own held piece; accepted frames already removed the hold.
      if(!ticket||this.drags.get(el)!==ticket||!el.classList.contains('drag')||!Object.values(this.tokens).includes(el))return Promise.resolve();
      const from=el.style.transform;
      this.drags.delete(el);el.classList.remove('drag');el.style.transform='';
      return this.animate(el,[{transform:from||'none'},{transform:'none'}],{duration:this.getDuration(),easing:'ease-out'});
    }
    async transition(frame,ticket){
      const kind=this.syncStyle();
      const old=this.set,next=parse(frame.fen),prior=this.tokens,tokens={},used=new Set(),mapping=[];
      const u=frame.uci||'';let from=u.slice(0,2),to=u.slice(2,4);
      if(frame.reverse&&frame.move?.san?.startsWith('O-'))from=(frame.move.san.startsWith('O-O-O')?'c':'g')+to[1];
      const p=old[from];
      const castle=p?.toLowerCase()==='k'&&(frame.move?.san?.startsWith('O-')||old[to]?.toLowerCase()==='r'&&isWhite(old[to])===isWhite(p)||Math.abs(files.indexOf(from[0])-files.indexOf(to[0]))===2);
      if(p&&castle){
        const rank=from[1],reverse=frame.reverse;
        const right=frame.move?.san?.startsWith('O-O-O')?false:reverse?from[0]==='g':old[to]?.toLowerCase()==='r'?to[0]>from[0]:to[0]==='g';
        const kingEnd=reverse?to:(right?'g':'c')+rank;
        const rookStart=reverse?(right?'f':'d')+rank:old[to]?.toLowerCase()==='r'?to:Object.keys(old).find(s=>old[s]===(isWhite(p)?'R':'r')&&s[1]===rank&&(right?s[0]>from[0]:s[0]<from[0])&&next[s]!==old[s]);
        const rookEnd=reverse?Object.keys(next).find(s=>next[s]===(isWhite(p)?'R':'r')&&s[1]===rank&&old[s]!==next[s]):(right?'f':'d')+rank;
        if(next[kingEnd]===p)mapping.push([from,kingEnd]);
        if(rookStart&&rookEnd&&next[rookEnd]===old[rookStart])mapping.push([rookStart,rookEnd]);
      }else if(p&&next[to]&&isWhite(p)===isWhite(next[to]))mapping.push([from,to]);
      for(const [a,b] of mapping){if(prior[a]){tokens[b]=prior[a];used.add(a);}}
      for(const [sq,symbol] of Object.entries(next)){
        if(tokens[sq])continue;
        if(old[sq]===symbol&&!used.has(sq)){tokens[sq]=prior[sq];used.add(sq);}
      }
      const pool={};
      for(const [sq,symbol] of Object.entries(old))if(!used.has(sq))(pool[symbol]??=[]).push(sq);
      for(const [sq,symbol] of Object.entries(next))if(!tokens[sq]){
        const candidate=pool[symbol]?.pop();tokens[sq]=candidate?prior[candidate]:this.piece(symbol);if(candidate)used.add(candidate);
      }
      const travel=[];
      const ms=frame.animate===false?0:this.getDuration();
      const origins=new Map();
      for(const [a,b] of mapping){const el=tokens[b];if(!el)continue;const x=el.getBoundingClientRect(),cell=this.cells.get(b).getBoundingClientRect(),source=this.cells.get(a).getBoundingClientRect();
        // A held drag has a real screen position. Never reset it to its source
        // while the request is in flight.
        origins.set(el,el.classList.contains('drag')?{x:x.x-cell.x-(cell.width-x.width)/2,y:x.y-cell.y-(cell.height-x.height)/2}:{x:source.x-cell.x,y:source.y-cell.y});
      }
      for(const [sq,el] of Object.entries(prior))if(!used.has(sq)){
        if(ms&&frame.uci){el.classList.add('ghost5');this.ghosts.add(el);}else el.remove();
      }
      for(const [sq,el] of Object.entries(tokens)){
        if(!el.dataset.flowSymbol)el.dataset.flowSymbol=next[sq];
        this.cells.get(sq).prepend(el);el.style.transform='';el.classList.remove('drag');
        const offset=origins.get(el);if(offset&&ms){el.style.willChange='transform';travel.push(this.animate(el,[{transform:`translate3d(${offset.x}px,${offset.y}px,0)`,zIndex:6},{transform:'translate3d(0,0,0)',zIndex:6}],{duration:ms,easing:'cubic-bezier(.23,.78,.25,1)'}).finally(()=>el.style.willChange=''));}
      }
      this.set=next;this.tokens=tokens;this.current=frame;this.onFrame(frame,next,tokens);
      event('start',{board:this.element.id,context:frame.context,key:frame.key,uci:frame.uci,duration:ms});
      const victims=[...this.ghosts];
      for(const el of victims)travel.push(this.animate(el,[{opacity:1},{opacity:0}],{delay:ms*.8,duration:ms*.2,fill:'forwards'}));
      if(kind==='expressive'&&ms)for(const el of victims)travel.push(this.accent(el.querySelector('.pieceSculpt'),[{transform:'scale(1)'},{transform:'scale(.97)'}],{delay:ms*.8,duration:ms*.2}));
      await Promise.allSettled(travel);
      if(ticket!==this.generation)return;
      for(const el of victims){el.remove();this.ghosts.delete(el);}
      // Promotion changes the glyph on arrival while retaining the SVG identity.
      for(const [a,b] of mapping)if(old[a]!==next[b])this.glyph(tokens[b],next[b]);
      const arrivalKind=this.syncStyle();
      if(ms&&arrivalKind!=='precise')for(const [,b]of mapping){const special=arrivalKind==='expressive'&&(frame.move?.san?.includes('=')||frame.move?.san?.includes('#'));this.accent(tokens[b]?.querySelector('.pieceSculpt'),[{transform:'scale(.985)',filter:special?'brightness(1.08)':'none'},{transform:'scale(1)',filter:'none'}],{duration:Math.min(90,ms*.4),easing:'ease-out'});}
      event('land',{board:this.element.id,context:frame.context,key:frame.key,uci:frame.uci,move:frame.move,sound:!!frame.sound,at:performance.now()});
    }
    async pump(){
      if(this.active)return;this.active=true;this.element.classList.add('flowPresenting');const ticket=this.generation;
      try{while(this.queue.length&&ticket===this.generation){const frame=this.queue.shift();await this.transition(frame,ticket);}}
      finally{if(ticket===this.generation){this.active=false;this.settle();}}
    }
  }
  function cancelAll(reason){for(const b of boards)b.cancel(reason);}
  addEventListener('pagehide',()=>cancelAll('pagehide'));
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');reduce.addEventListener('change',()=>{if(reduce.matches)for(const b of boards)for(const a of b.animations)a.finish();});
  return {Surface,profiles,duration,character,cancelAll,get boards(){return [...boards];}};
})();
