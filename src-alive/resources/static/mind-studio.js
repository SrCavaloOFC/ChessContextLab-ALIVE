"use strict";
// The recorder mixes only generated PCM with this Studio canvas. No capture APIs.
const MindStudio=(()=>{
  const q=s=>document.querySelector(s),safe=fn=>async(...args)=>{try{return await fn(...args)}catch(error){message(error.message)}};
  function controls(){
    if(q('#mindStudioNarrated')||!q('#mindWorkspace'))return;
    const button=document.createElement('button');button.id='mindStudioNarrated';button.textContent='Studio · revisão narrada';
    button.onclick=safe(()=>{MindNarration.stop();return studio5(MindReview.state.g,MindReview.state.index);});q('#mindEvidence').after(button);
  }
  function codec(){return ['video/webm;codecs=vp8,opus','video/webm;codecs=vp9,opus'].find(type=>window.MediaRecorder?.isTypeSupported(type));}
  function captions(canvas,info,seconds,coach,phase,portrait,portraitIndex,tokens){
    const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,wide=w>h;
    const x=w*.025,y=h*(wide?.44:.855),width=w*(wide?.37:.95),height=h*(wide?.53:.14),font=Math.max(10,Math.min(w,h)*.018);
    ctx.fillStyle='#101417';ctx.fillRect(x,y,width,height);ctx.fillStyle='#76e1c4';ctx.font='700 '+font+'px sans-serif';
    const face=Math.min(width*.16,height*.65),gap=font*.6;
    if(portrait&&portraitIndex>=0)ctx.drawImage(portrait,(portraitIndex%4)*portrait.width/4,Math.floor(portraitIndex/4)*portrait.height/3,portrait.width/4,portrait.height/3,x,y+font,face,face*1.15);
    const tx=x+(portrait?face+gap:0),available=width-(tx-x);ctx.fillText(coach+' · '+phase,tx,y+font,available);
    let active=0;for(let n=0;n<info.words.length;n++){if(info.words[n].seconds<=seconds)active=n;else break;}
    const square=info.words[active]?.text.match(/\b([a-h][1-8])\b/)?.[1];
    if(square){
      const flipped=q('#turn5').checked,size=Math.floor(Math.min(w*.86,h*(wide?.86:.68))/8)*8,cell=size/8;
      const ox=wide?w-size-.07*h:(w-size)/2,oy=(h-size)/2,col=files.indexOf(square[0]),row=8-+square[1];
      ctx.save();ctx.strokeStyle='#fffdf5';ctx.lineWidth=Math.max(2,cell*.04);ctx.setLineDash([cell*.1,cell*.08]);ctx.strokeRect(ox+(flipped?7-col:col)*cell+3,oy+(flipped?7-row:row)*cell+3,cell-6,cell-6);ctx.restore();
    }
    // A short moving transcript keeps the actual spoken word readable in every ratio.
    // SAPI can mark the same source span several times while spelling a square.
    // Draw original text tokens once; the native events only select the time.
    const selected=Math.max(0,tokens.findIndex(token=>token.start<=info.words[active]?.start&&token.end>info.words[active]?.start));
    const words=tokens.slice(Math.max(0,selected-5),Math.max(0,selected-5)+30);let atX=tx,atY=y+font*2.6;
    ctx.font=font+'px sans-serif';
    for(const word of words){const text=word.text+' ',size=ctx.measureText(text).width;
      if(atX+size>tx+available){atX=tx;atY+=font*1.45;}if(atY>y+height-font*.2)break;
      if(word===tokens[selected]){ctx.fillStyle='#f5bf76';ctx.fillRect(atX-1,atY-font,size,font*1.25);ctx.fillStyle='#101417';}else ctx.fillStyle='#f0f4f4';
      ctx.fillText(text,atX,atY);atX+=size;
    }
  }
  async function ready(event){
    const studio=event.detail,{modal,canvas,game}=studio;if(!game.finished||!game.history.length)return;
    const box=document.createElement('details');box.id='mindStudioExport';box.className='mindCard';
    box.innerHTML='<summary>MIND · exportar revisão narrada</summary><p>Voz local e legendas por palavra. O vídeo usa o áudio gerado e o tabuleiro desta janela.</p><div class="pair"><label>Primeiro meio-lance<input id="mindMovieFrom" type="number" min="1" max="'+game.history.length+'" value="'+Math.max(1,studio.start)+'"></label><label>Último meio-lance<input id="mindMovieTo" type="number" min="1" max="'+game.history.length+'" value="'+Math.min(game.history.length,Math.max(1,studio.start)+2)+'"></label></div><label>Treinador<select id="mindMovieCoach"></select></label><label>Voz nativa<select id="mindMovieVoice"><option value="">Padrão do Windows</option></select></label><div class="pair"><label>Velocidade<input id="mindMovieRate" type="range" min="0.6" max="1.5" step="0.1" value="1"></label><label>Volume do vídeo<input id="mindMovieVolume" type="range" min="0" max="1" step="0.1" value="0.8"></label></div><button id="mindMovieExport" type="button">Exportar WebM narrado</button><button id="mindMovieCancel" type="button" hidden>Cancelar exportação</button><p id="mindMovieStatus" role="status">Até 24 meios-lances e 15 minutos por trecho. A gravação acompanha a duração da fala.</p><button id="mindMovieDetails" type="button" hidden>Salvar detalhes da exportação</button>';
    modal.querySelector('.studio5 > div').append(box);
    const get=id=>box.querySelector('#'+id),button=get('mindMovieExport'),cancelButton=get('mindMovieCancel'),status=get('mindMovieStatus');
    button.disabled=true;let controller=null,lastReport,review;
    modal.addEventListener('close',()=>controller?.abort());
    if(!codec()||!canvas.captureStream){status.textContent='Este WebView não oferece WebM com vídeo e áudio compatíveis.';return;}
    try{
      const [data,catalogue,voices]=await Promise.all([api('mind',{cmd:'get',id:game.id}),api('mind',{cmd:'catalogue'}),MindNarration.getVoices()]);
      if(!modal.isConnected)return;review=data.review;
      if(!review?.entries.length){status.textContent='Primeiro inicie a revisão MIND desta partida.';return;}
      for(const coach of catalogue.coaches)get('mindMovieCoach').add(new Option(coach.name,coach.id));
      get('mindMovieCoach').value=MindReview.state.coach==='auto'?'helena':MindReview.state.coach;
      if(!get('mindMovieCoach').value)get('mindMovieCoach').selectedIndex=0;
      for(const voice of voices)get('mindMovieVoice').add(new Option(voice.name+' · '+voice.language,'sapi:'+voice.id));
      if(!voices.length){status.textContent='Instale uma voz local compatível no Windows para exportar a narração.';return;}
      button.disabled=false;
      cancelButton.onclick=()=>controller?.abort();
      get('mindMovieDetails').onclick=()=>download(JSON.stringify(lastReport,null,2),'mind-studio-export.json');
      button.onclick=()=>{
        // Resume while this click still carries user activation; this context
        // connects solely to the recorder destination, never to the loudspeaker.
        const audio=new AudioContext();audio.resume().catch(error=>message(error.message));
        controller=new AbortController();record(audio,catalogue.coaches,controller.signal).catch(error=>{status.textContent=error.message;message(error.message);});
      };
    }catch(error){status.textContent=error.message;}
    async function record(audio,coaches,signal){
      const selectedCoach=get('mindMovieCoach').value,voice=get('mindMovieVoice').value,rate=+get('mindMovieRate').value,volume=+get('mindMovieVolume').value;
      const from=+get('mindMovieFrom').value,to=+get('mindMovieTo').value;
      const inputs=[...modal.querySelectorAll('.studio5 input,.studio5 select,.studio5 button')].filter(node=>node!==cancelButton);
      const prior=inputs.map(node=>[node,node.disabled]);let recorder,stream,drawFrame,source,gain,stopped;
      const abort=()=>{try{source?.stop();}catch{}if(recorder?.state==='recording')recorder.stop();};signal.addEventListener('abort',abort,{once:true});
      try{
        if(!Number.isInteger(from)||!Number.isInteger(to)||from<1||to<from||to>game.history.length||to-from>=24)throw Error('Escolha um trecho válido de até 24 meios-lances.');
        const entries=Array.from({length:to-from+1},(_,n)=>review.entries.find(e=>e.ply===from+n));if(entries.some(e=>!e))throw Error('Aguarde a análise de todos os lances escolhidos.');
        studio.stop();MindNarration.stop();prior.forEach(([node])=>node.disabled=true);cancelButton.hidden=false;get('mindMovieDetails').hidden=true;
        let bytes=0,duration=0;const clips=[];
        for(const entry of entries){
          if(signal.aborted)return;status.textContent='Preparando voz local · '+entry.ply+' / '+to;
          const clip=await MindNarration.prepare({cmd:'speech',id:game.id,ply:entry.ply,coach:selectedCoach,level:'beginner',voice,rate,mode:'comment'},()=>!signal.aborted);
          if(!clip||signal.aborted)return;bytes+=clip.buffer.length*clip.buffer.numberOfChannels*4;duration+=clip.buffer.duration;
          if(bytes>96*1024*1024||duration>900)throw Error('Este trecho excede o limite de áudio. Escolha menos lances.');
          const captionTokens=[...clip.info.text.matchAll(/\S+/gu)].map(match=>({start:match.index,end:match.index+match[0].length,text:match[0]}));clips.push({...clip,entry,captionTokens});
        }
        let portrait=null;try{portrait=new Image();portrait.src='/static/mind-coaches-atlas.png';await portrait.decode();}catch{portrait=null;}
        const coach=coaches.find(c=>c.id===selectedCoach),base=coach?.base||coach?.id,portraitIndex=coaches.filter(c=>!c.id.startsWith('custom-')).findIndex(c=>c.id===base);
        const width=Math.round(Math.min(1,+q('#ratio5').value)*960/2)*2;studio.moveTo(from,width);
        const destination=audio.createMediaStreamDestination();stream=canvas.captureStream(24);for(const track of destination.stream.getAudioTracks())stream.addTrack(track);
        const chunks=[];let recordedBytes=0,recorderError;
        recorder=new MediaRecorder(stream,{mimeType:codec()});
        stopped=new Promise(resolve=>{recorder.onstop=resolve;});
        recorder.onerror=event=>{recorderError=event.error||Error('O gravador de vídeo falhou.');abort();};
        recorder.ondataavailable=event=>{if(!event.data.size)return;recordedBytes+=event.data.size;if(recordedBytes>180*1024*1024){recorderError=Error('O vídeo excedeu 180 MB. Escolha um trecho menor.');abort();}else chunks.push(event.data);};
        const timeline=[],started=performance.now();let frameCount=0,maxFrameGap=0,lastFrame=started,lastRendered=-Infinity;
        recorder.start(1000);
        for(const clip of clips){
          if(signal.aborted||recorderError)break;studio.moveTo(clip.entry.ply,width);
          status.textContent='Gravando narração · '+clip.entry.ply+' / '+to;
          source=audio.createBufferSource();source.buffer=clip.buffer;gain=audio.createGain();gain.gain.value=volume;source.connect(gain);gain.connect(destination);
          const start=audio.currentTime+.04;timeline.push({ply:clip.entry.ply,fen:clip.entry.fen_after,text:clip.info.text,words:clip.info.words,startSeconds:(performance.now()-started)/1000+.04,durationSeconds:clip.buffer.duration});
          const paint=()=>{if(signal.aborted)return;const now=performance.now();
            if(now-lastRendered>=1000/24-1){maxFrameGap=Math.max(maxFrameGap,now-lastFrame);lastFrame=now;lastRendered=now;frameCount++;
              studio.draw(width);captions(canvas,clip.info,audio.currentTime-start,coach?.name||selectedCoach,clip.entry.phase,portrait,portraitIndex,clip.captionTokens);
            }drawFrame=requestAnimationFrame(paint);
          };paint();
          await new Promise(resolve=>{source.onended=resolve;source.start(start);});cancelAnimationFrame(drawFrame);source.disconnect();gain.disconnect();source=null;gain=null;
        }
        if(recorder.state==='recording')recorder.stop();await stopped;
        if(recorderError)throw recorderError;if(signal.aborted)return;
        const blob=new Blob(chunks,{type:codec()});if(!blob.size)throw Error('O WebView não gerou o vídeo.');
        lastReport={formatVersion:1,game:game.id,from,to,coach:selectedCoach,voice:clips[0].info.voice,rate,volume,mime:blob.type,bytes:blob.size,width:canvas.width,height:canvas.height,audioTracks:stream.getAudioTracks().length,videoTracks:stream.getVideoTracks().length,requestedFrameRate:24,renderCallbacks:frameCount,maxRenderGapMs:Math.round(maxFrameGap),elapsedSeconds:(performance.now()-started)/1000,sourceAudioSeconds:duration,microphoneUsed:false,systemAudioCaptured:false,systemVolumeChanged:false,timeline};
        saveMedia5(blob,'webm');get('mindMovieDetails').hidden=false;status.textContent='Vídeo narrado gerado · '+from+' a '+to+' · '+duration.toFixed(1)+' s de voz.';
        window.dispatchEvent(new CustomEvent('mind:studio-exported',{detail:lastReport}));
      }finally{
        signal.removeEventListener('abort',abort);abort();cancelAnimationFrame(drawFrame);source?.disconnect();gain?.disconnect();stream?.getTracks().forEach(track=>track.stop());await audio.close();
        prior.forEach(([node,disabled])=>{if(node.isConnected)node.disabled=disabled;});cancelButton.hidden=true;if(!studio.aborted)studio.draw();if(signal.aborted&&!studio.aborted)status.textContent='Exportação cancelada. Nenhum vídeo parcial foi salvo.';
      }
    }
  }
  window.addEventListener('mind:open',controls);window.addEventListener('studio:ready',safe(ready));
  return {codec};
})();
