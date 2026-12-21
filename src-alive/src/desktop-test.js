window.addEventListener('load', async () => {
    async function wait(check) {
        const end = Date.now() + 20000;
        while (Date.now() < end) {
            try { if (check()) return; } catch (_) {}
            await new Promise(resolve => setTimeout(resolve, 40));
        }
        throw Error('Tempo de espera da janela WebView2');
    }
    let result;
    const errors=[];window.addEventListener("error",event=>errors.push(event.message));
    window.addEventListener("unhandledrejection",event=>errors.push(String(event.reason)));
    try {
        await wait(() => !!dash && !!document.querySelector('.miniBoard5'));
        if (dash.bank !== 102347 || dash.bots.length !== 32) throw Error('Catálogo não carregou');
        await go('training');
        await wait(() => document.querySelectorAll('.square').length === 64);
        document.querySelector('[data-color=white]').click();
        document.querySelector('#start').click();
        await wait(() => !!game && !busy && !game.pending && game.legal.includes('e2e4'));
        const updated = await api('move', {id:game.id, revision:game.revision, uci:'e2e4'});
        show(updated);
        await wait(() => game.history.length === 2 && !game.pending && document.querySelectorAll('#moveList button').length === 2);
        const nativeBoard=document.querySelectorAll('.square').length;
        const finished=await api('finish',{id:game.id,revision:game.revision});
        show(finished);
        const reviewButton=[...document.querySelectorAll('button')].find(b=>b.textContent==='Revisão com treinador');
        if(!reviewButton)throw Error('Botão de revisão com treinador ausente no encerramento');
        reviewButton.click();
        await wait(()=>MindReview.state.r?.complete&&document.querySelectorAll('.mindSquare').length===64);
        const evidence=MindReview.state.r.entries;
        if(evidence.length!==2||!evidence.every(e=>e.explanation?.text&&e.facts.length))throw Error('Evidências MIND ausentes na janela nativa');
        if(!document.querySelector('#mindExtra')||!document.querySelector('.mindAtlas'))throw Error('Ferramentas MIND não carregaram');
        if(MindReview.state.r.rules!=='mind-evidence-7')throw Error('Regras MIND antigas');
        for(const id of ['mindLayoutControls','mindNarrationStatus','mindPhaseReport'])if(!document.getElementById(id))throw Error('Componente ausente: '+id);
        const sourceGame=MindReview.state.g,sourceHistory=JSON.stringify(sourceGame.history);
        document.querySelector('#mindRetry').click();
        await wait(()=>!!document.querySelector('#mindHint')&&!document.querySelector('#mindHint').disabled);
        document.querySelector('#mindHint').click();
        await wait(()=>document.querySelector('#mindTryResult')?.textContent.includes('Dica 1 de 6'));
        const assistance=await api('mind',{cmd:'hintState',id:sourceGame.id,ply:MindReview.state.index});
        if(assistance.level!==1||assistance.requests!==1||assistance.solution_revealed)throw Error('Assistência nativa não persistiu');
        document.querySelector('#mindReturn').click();
        const density=document.querySelector('#mindDensity');density.value='compact';density.dispatchEvent(new Event('change'));
        await MindLayout.flush();
        if(document.querySelector('#mindWorkspace').dataset.density!=='compact')throw Error('Layout nativo não aplicou');
        document.querySelector('#mindLayoutReset').click();await MindLayout.flush();
        const voiceCatalogue=await api('mind',{cmd:'speechVoices'});const voices=await MindNarration.getVoices();if(!voices.length)throw Error('Voz nativa não encontrada');
        const clip=await api('mind',{cmd:'speechPreview',text:'O cavalo salta para f3.',rate:1.5});
        const wave=await (await fetch(clip.audio_url)).arrayBuffer(),ctx=new AudioContext();
        const pcm=await ctx.decodeAudioData(wave);let peak=0;for(const value of pcm.getChannelData(0))peak=Math.max(peak,Math.abs(value));
        await ctx.close();
        if(!(pcm.duration>0&&peak>0&&clip.words.length>0))throw Error('PCM nativo silencioso ou sem palavras');
        if(JSON.stringify((await api('state?id='+sourceGame.id)).history)!==sourceHistory)throw Error('Homologação alterou a partida');
        const nativeExtensions={hints:assistance,layoutSaved:true,unavailableVoices:voiceCatalogue.unavailable,voice:clip.voice.name,duration:pcm.duration,peak,wordMarkers:clip.words.length,physicalPlaybackAudited:false};
        await MindReview.learning();
        await wait(()=>!!document.querySelector('#mindPlan'));
        if(errors.length)throw Error(errors.join('; '));
        result = {status:'passed',version:'5.1.1',rules:'mind-evidence-7',nativeExtensions,uiErrors:errors,title:document.title,bank:dash.bank,board:nativeBoard,moves:finished.history.map(m=>m.san),mind:{reviewed:evidence.length,perspective:evidence[0].perspective,learning:true,localVoices:window.speechSynthesis?.getVoices().filter(v=>v.localService).map(v=>({name:v.name,lang:v.lang}))||[]},webview:navigator.userAgent};
    } catch (error) { result = {status:'failed',error:String(error)}; }
    await fetch('/api/prefs',{method:'POST',headers:{'X-Chess-Lab':'1','Content-Type':'application/json'},body:JSON.stringify({__native_test:result})});
});
