window.addEventListener('load', async () => {
    async function wait(check) {
        const end = Date.now() + 20000;
        while (Date.now() < end) {
            try { if (check()) return; } catch (_) {}
            await new Promise(resolve => setTimeout(resolve, 40));
        }
        throw Error('Tempo de espera da janela WebView2: '+String(check).slice(0,220));
    }
    async function finishCoach(){
        await wait(()=>!busy&&!drag&&(PuzzleCoach.active||!PuzzleCoach.pending));
        while(PuzzleCoach.active){
            await wait(()=>!PuzzleCoach.demonstration.advancing&&!document.querySelector('#puzzleCoachBoard').classList.contains('flowPresenting'));
            const at=PuzzleCoach.demonstration.index;document.querySelector('[data-coach-exit]').click();
            await wait(()=>!PuzzleCoach.active||PuzzleCoach.demonstration.index===at+1&&!PuzzleCoach.demonstration.advancing&&!document.querySelector('#puzzleCoachBoard').classList.contains('flowPresenting'));
        }
        await PuzzleCoach.wait();
    }
    let result;
    const errors=[];window.addEventListener("error",event=>errors.push(event.message));
    window.addEventListener("unhandledrejection",event=>errors.push(String(event.reason)));
    try {
        await wait(() => !!dash && !!document.querySelector('.miniBoard5'));
        if (dash.bank !== 102347 || dash.bots.length !== 32) throw Error('Catálogo não carregou');
        const updateChannel=await api('updates');
        if(!updateChannel.enabled||!['official','testing'].includes(updateChannel.channel)||updateChannel.currentVersion!=='__CCL_APP_VERSION__'||updateChannel.canInstall)throw Error('Canal nativo de atualizações inválido ou instalação permitida durante homologação');
        await wait(()=>typeof Aurea!=='undefined'&&Aurea.metrics!==null);
        const aurea={primaryNavigation:document.querySelectorAll('#rail nav>button').length,dailySquares:document.querySelectorAll('#aureaDaily .miniBoard5>i').length,metricsAvailable:true,themesSaved:[]};
        if(aurea.primaryNavigation!==10||aurea.dailySquares!==64)throw Error('Dashboard AUREA incompleto no WebView2');
        for(const theme of ['classic','aurea']){
            document.querySelector('#settings').click();document.querySelector('[data-aurea-category=appearance]').click();
            const field=document.querySelector('#aureaTheme');field.value=theme;field.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#savePrefs').click();
            await wait(()=>!document.querySelector('#settingsModal').open&&pref.aureaTheme===theme&&document.body.dataset.aurea===theme);
            aurea.themesSaved.push(theme);
        }
        await go('training');
        await wait(() => document.querySelectorAll('#chessboard .square').length === 64);
        document.querySelector('[data-color=white]').click();
        document.querySelector('#start').click();
        await wait(() => !!game && !busy && !game.pending && game.legal.includes('e2e4'));
        const beforeFlowMove=structuredClone(game);
        const updated = await api('move', {id:game.id, revision:game.revision, uci:'e2e4'});
        const flowEvents=[];const flowObserver=e=>{if(e.detail.board==='chessboard')flowEvents.push({type:e.type,...e.detail,time:performance.now()});};
        for(const type of ['flow:start','flow:land'])addEventListener(type,flowObserver);
        show(beforeFlowMove);await mainMotion.wait();flowEvents.length=0;
        game=updated;ply=game.history.length;render(game.history[0].uci);await mainMotion.wait();
        for(const type of ['flow:start','flow:land'])removeEventListener(type,flowObserver);
        const landed=flowEvents.filter(e=>e.type==='flow:land');
        if(landed.length!==2||landed.map(e=>e.uci).join(',')!==game.history.map(m=>m.uci).join(','))throw Error('FLOW perdeu ordem dos dois meios-lances nativos');
        const starts=flowEvents.filter(e=>e.type==='flow:start');if(starts[1].time<landed[0].time)throw Error('FLOW sobrepôs apresentações nativas');
        FlowUI.quickSettings();const flowProfile=document.querySelector('[data-quick=flowMotion]');flowProfile.value='smooth';flowProfile.dispatchEvent(new Event('input',{bubbles:true}));await FlowUI.pendingSave;
        if(pref.flowMotion!=='smooth')throw Error('FLOW não salvou preferência nativa');
        const tableBefore=JSON.stringify(await api('state?id='+game.id)),savedTable=pref.activeTable;
        const selectNative=(selector,value)=>{const el=document.querySelector(selector);el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));};
        selectNative('#tablePreset','library');
        if(!TableStyles.previewing||pref.activeTable!==savedTable)throw Error('Prévia nativa alterou a configuração salva');
        document.querySelector('#tableCancel').click();
        await wait(()=>!TableStyles.previewing&&!document.querySelector('#tablePreset').disabled);
        selectNative('#tablePreset','aurea');document.querySelector('#tableApply').click();
        await wait(()=>!TableStyles.previewing&&pref.activeTable==='aurea'&&!document.querySelector('#tableSave').disabled);
        if(pref.pieces!=='entalhe'||document.querySelectorAll('#chessboard .piece[data-piece-family=entalhe]').length!==32)throw Error('Família Entalhe incompleta no WebView2');
        document.querySelector('#tableName').value='Mesa nativa';document.querySelector('#tableSave').click();
        await wait(()=>pref.tableCombinations.some(c=>c.name==='Mesa nativa'));
        for(const type of ['q','r','b','n']){
            document.querySelector('[data-preview=promotion]').click();document.querySelector('[data-preview-piece='+type+']').click();
            await wait(()=>ContextMotionEngine.boards.find(s=>s.element.id==='flowPreview').tokens.a8?.dataset.flowSymbol===type.toUpperCase());
        }
        document.querySelector('[data-preview=promotion]').click();document.querySelector('[data-preview=cancel-promotion]').click();
        if(JSON.stringify(await api('state?id='+game.id))!==tableBefore)throw Error('Prévia nativa modificou a partida');
        const tableSaved=(await api('dashboard')).profile;if(!tableSaved.tableCombinations.some(c=>c.name==='Mesa nativa'))throw Error('Combinação nativa não persistiu');
        document.querySelector('#flowQuick').close();await wait(()=>!document.querySelector('#flowPreview'));
        const offline=new OfflineAudioContext(1,48000,48000),effect=(await ContextResonance.preload('standard',offline),ContextResonance.buffer(offline,'capture','standard')),source=offline.createBufferSource();source.buffer=effect;source.connect(offline.destination);source.start();const rendered=await offline.startRendering();let effectPeak=0;for(const v of rendered.getChannelData(0))effectPeak=Math.max(effectPeak,Math.abs(v));if(!(effectPeak>0&&effectPeak<1))throw Error('PCM FLOW nativo inválido');
        const flowNative={queue:flowEvents,quickSettingsSaved:true,originalPcmPeak:effectPeak,physicalPlaybackAudited:false};
        const soundPrefs={pack:pref.pack,activeTable:pref.activeTable},soundProof=[];
        for(const pack of ['standard','metal','marble']){
            FlowUI.quickSettings();const select=document.querySelector('#flowQuick [data-quick=pack]');
            select.value=pack;select.dispatchEvent(new Event('input',{bubbles:true}));await FlowUI.pendingSave;
            if((await api('dashboard')).profile.pack!==pack)throw Error('Pacote sonoro não persistiu no WebView2');
            document.querySelector('#flowQuick').close();
            // close is queued; its preview teardown intentionally cancels preview
            // voices. Finish that lifecycle before measuring a new PCM source.
            await wait(()=>!document.querySelector('#flowPreview'));
            const context=new OfflineAudioContext(1,48000,48000),decoded=await ContextResonance.preload(pack,context);
            if(decoded.length!==9||decoded.some(b=>b.duration<=0||b.duration>10))throw Error('Pacote PCM incompleto no WebView2');
            const self=ContextResonance.buffer(context,'move',pack,'self'),opponent=ContextResonance.buffer(context,'move',pack,'opponent');
            if(self===opponent||self!==ContextResonance.buffer(context,'move',pack,'self'))throw Error('Cache ou lados do áudio incorretos');
            if(ContextResonance.play('capture',{...pref,mute:false,volume:50,capturesVolume:80,disabled:[],audioScope:'preview'},context)!==true)throw Error('Captura nativa não iniciou: '+pack);
            if(ContextResonance.diagnostics().lastPlayed.file!=='sound-'+pack+'-capture.wav')throw Error('Captura não usou o arquivo do pacote');
            const rendered=await context.startRendering(),samples=rendered.getChannelData(0);let peak=0;
            for(const v of samples)peak=Math.max(peak,Math.abs(v));
            if(!(peak>0.0001&&peak<=1))throw Error('Renderização PCM do pacote sonoro vazia ou inválida: '+pack+' · '+peak);
            ContextResonance.cancel('preview');soundProof.push({pack,decoded:decoded.length,capturePeak:peak});
        }
        await savePrefs(soundPrefs);
        flowNative.soundPacks={packs:soundProof,decodedFiles:27,cacheReused:true,ownOpponentDistinct:true,selectionSaved:true,offlinePcmRendered:true,gameUnchanged:JSON.stringify(await api('state?id='+game.id))===tableBefore};
        if(!flowNative.soundPacks.gameUnchanged)throw Error('Escolha de som alterou a partida nativa');
        const queueContext=new OfflineAudioContext(1,48000,48000),queueOptions={...pref,pack:'standard',mute:false,volume:50,movesVolume:80,disabled:[],audioScope:'game'};
        await ContextResonance.preload('standard',queueContext);
        ContextResonance.play('move',queueOptions,queueContext);const ownClip={...ContextResonance.diagnostics().lastPlayed};
        ContextResonance.play('opponent',queueOptions,queueContext);const opponentClip={...ContextResonance.diagnostics().lastPlayed};
        if(opponentClip.when<ownClip.when+ownClip.duration||ownClip.file===opponentClip.file)throw Error('Fila nativa sobrepôs os dois efeitos');
        const queuedPcm=await queueContext.startRendering(),boundary=Math.round(opponentClip.when*queuedPcm.sampleRate);let firstPeak=0,secondPeak=0;
        for(const [i,v] of queuedPcm.getChannelData(0).entries()){if(i<boundary)firstPeak=Math.max(firstPeak,Math.abs(v));else secondPeak=Math.max(secondPeak,Math.abs(v));}
        if(!(firstPeak>0&&secondPeak>0&&firstPeak<=1&&secondPeak<=1))throw Error('Fila nativa perdeu um dos efeitos PCM');
        ContextResonance.cancel('game');flowNative.gameAudioQueue={noOverlap:true,ownOpponentDistinct:true,firstPcmPeak:firstPeak,secondPcmPeak:secondPeak};
        flowNative.tableRefinement={previewCancelled:true,applied:'aurea',family:'entalhe',personalCombinationPersisted:true,promotions:['q','r','b','n','cancel'],gameUnchanged:true};
        await wait(() => game.history.length === 2 && !game.pending && document.querySelectorAll('#moveList button').length === 2);
        const nativeBoard=document.querySelectorAll('#chessboard .square').length;
        const finished=await api('finish',{id:game.id,revision:game.revision});
        show(finished);
        const reviewButton=[...document.querySelectorAll('button')].find(b=>b.textContent==='Revisão com treinador');
        if(!reviewButton)throw Error('Botão de revisão com treinador ausente no encerramento');
        reviewButton.click();
        await wait(()=>MindReview.state.r?.complete&&document.querySelectorAll('.mindSquare').length===64);
        const evidence=MindReview.state.r.entries;
        await savePrefs({mute:false,flowReviewSound:true});wake();await ContextResonance.preload(pref.pack,ac);
        MindReview.jumpTo(0);await MindReview.waitForMotion();
        const reviewSounds=[],listenReview=e=>{if(e.detail.scope==='review')reviewSounds.push(e.detail);};
        addEventListener('resonance:play',listenReview);
        MindReview.step(1);await MindReview.waitForMotion();MindReview.step(1);await MindReview.waitForMotion();
        removeEventListener('resonance:play',listenReview);
        if(reviewSounds.length!==2||!reviewSounds[0].file.endsWith('-move-self.wav')||!reviewSounds[1].file.endsWith('-move-opponent.wav')||Object.keys(sounds).length!==9)throw Error('Revisão nativa não reproduziu os nove efeitos fornecidos');
        flowNative.reviewAudio={sameRecordedFiles:true,ownOpponentDistinct:true,nineEffectsOnly:true,enabled:true};
        MindReview.jumpTo(1);await MindReview.waitForMotion();
        if(evidence.length!==2||!evidence.every(e=>e.explanation?.text&&e.facts.length))throw Error('Evidências MIND ausentes na janela nativa');
        if(!document.querySelector('#mindExtra')||!document.querySelector('.mindAtlas'))throw Error('Ferramentas MIND não carregaram');
        if(MindReview.state.r.rules!=='mind-evidence-8')throw Error('Regras MIND antigas');
        await wait(()=>document.querySelectorAll('#mindBoard .reviewGradeBadge').length===1);
        const selectedGrade=MindReview.currentEntry.visual.primary_key;
        if(document.querySelector('#mindBoard .reviewGradeBadge').dataset.classification!==selectedGrade||document.querySelector('#reviewClassificationCard [data-classification]')?.dataset.classification!==selectedGrade||document.querySelector('#mindMoves [data-mply="1"]')?.dataset.classification!==selectedGrade)throw Error('Classificação divergente na revisão nativa');
        let classificationAnimations=0;const listenGrade=e=>{if(e.detail.animated)classificationAnimations++;};addEventListener('review:classification-land',listenGrade);
        await MindReview.refresh();await MindReview.refresh();
        if(classificationAnimations!==0)throw Error('Atualização repetiu a animação de classificação');
        MindReview.jumpTo(2);await MindReview.waitForMotion();await wait(()=>!!document.querySelector('#mindBoard [data-sq="'+MindReview.currentEntry.destination+'"] .reviewGradeBadge'));
        MindReview.jumpTo(0);if(document.querySelector('#mindBoard .reviewGradeBadge'))throw Error('Posição inicial recebeu uma classificação');
        MindReview.jumpTo(1);await MindReview.waitForMotion();await wait(()=>!!document.querySelector('#mindBoard .reviewGradeBadge'));
        removeEventListener('review:classification-land',listenGrade);
        if(document.querySelector('#chessboard .reviewGradeBadge'))throw Error('Classificação vazou para a partida normal');
        MindReview.jumpTo(2);await MindReview.waitForMotion();
        const reviewFilter=document.querySelector('#mindFilter');reviewFilter.value='socratic';reviewFilter.dispatchEvent(new Event('change'));
        await wait(()=>!document.querySelector('#mindBoard .reviewGradeBadge'));
        document.querySelector('#mindRevealEvidence').click();await wait(()=>!!document.querySelector('#mindBoard .reviewGradeBadge'));
        if(document.querySelectorAll('#mindMoves .reviewGradeIcon').length!==1||document.querySelector('#reviewClassificationSummary').textContent||!document.querySelector('#mindReport').hidden)throw Error('Revelar um lance socrático revelou classificações futuras');
        let revealedAssistance;
        for(let attempt=0;attempt<50;attempt++){revealedAssistance=await api('mind',{cmd:'hintState',id:MindReview.state.g.id,ply:2});if(revealedAssistance.level===6&&revealedAssistance.solution_revealed)break;await new Promise(resolve=>setTimeout(resolve,40));}
        if(revealedAssistance.level!==6||!revealedAssistance.solution_revealed)throw Error('A revelação socrática perdeu o registro da ajuda utilizada');
        reviewFilter.value='all';reviewFilter.dispatchEvent(new Event('change'));await wait(()=>!document.querySelector('#mindReport').hidden);
        MindReview.jumpTo(1);await MindReview.waitForMotion();await wait(()=>!!document.querySelector('#mindBoard .reviewGradeBadge'));
        flowNative.reviewClassifications={sameBoardCardList:true,landingDestination:true,noRefreshReplay:true,noInitialBadge:true,noLiveGameHints:true,socraticSelectedOnly:true,helpExposurePreserved:true};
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
        // Exercise the actual terminal API transition, rather than a diagram
        // whose finished flag is artificially kept false.
        await api('prefs',{autoReview:false});
        const nativeSettings=(await api('health')).settings;
        await api('settings',{...nativeSettings,threads:1,hash:32,depth:8,skill:20,search_ms:80});
        const setupMate=await api('study',{moves:['f2f3','e7e5','g2g4']});
        let terminal=await api('start',{mode:'custom',side:'white',fen:setupMate.fen,defer:true});
        show(terminal);clearTimeout(poll);await mainMotion.wait();
        for(let i=0;i<150&&terminal.pending;i++){terminal=await api('state?id='+terminal.id);if(terminal.pending)await new Promise(resolve=>setTimeout(resolve,20));}
        if(!terminal.finished||!terminal.history.at(-1)?.san.includes('#'))throw Error('A posição de mate nativa não terminou em mate legal');
        const nativeTone=tone,terminalEffects=[];
        try{
            tone=function(name,...args){terminalEffects.push(name);return nativeTone(name,...args);};
            game=terminal;ply=game.history.length;render(game.history.at(-1).uci);await mainMotion.wait();endSound();await Promise.resolve();
        }finally{tone=nativeTone;}
        if(terminalEffects.filter(n=>n==='end').length!==1||terminalEffects.some(n=>['mate','win','loss','draw'].includes(n)))throw Error('O mate nativo perdeu ou duplicou o efeito único de fim da partida: '+terminalEffects.join(','));
        flowNative.terminalMate={san:terminal.history.at(-1).san,landingSound:true,resultSoundNotDuplicated:true};
        const recoveredActions=[];
        for(const action of ['move','peek','resign','start']){
            let saved=await api('start',{mode:action==='peek'?'blindgame':'local',side:'white'});
            if(action==='start')saved=await api('finish',{id:saved.id,revision:saved.revision});
            show(saved);await mainMotion.wait();
            const originalApi=api;let submissions=0;
            try{
                api=async function(route,...args){const response=await originalApi(route,...args);if(route===action){submissions++;throw Error('Falha simulada após confirmação');}return response;};
                if(action==='move')await sendMove('e2e4');else await act(action,action==='start'?{mode:'local',side:'white'}:{});
            }finally{api=originalApi;}
            const id=action==='start'?(await api('dashboard')).active?.id:saved.id;
            const confirmed=await api('state?id='+id);
            if(submissions!==1||busy||game.id!==confirmed.id||game.revision!==confirmed.revision||game.aids!==confirmed.aids||game.finished!==confirmed.finished||JSON.stringify(game.history)!==JSON.stringify(confirmed.history))throw Error('Recuperação nativa incorreta: '+action);
            recoveredActions.push(action);
            if(!confirmed.finished)await api('finish',{id:confirmed.id,revision:confirmed.revision});
        }
        // A legal chess move can still be rejected by a lesson. Its unchanged
        // FEN must release the held SVG even though no board frame is queued.
        await lessonPage(0);await mainMotion.wait();
        const lessonFen=game.initial,nativeRook=mainMotion.tokens.a1;
        for(let i=0;i<4;i++){
            selected='a1';mainMotion.holdDrag(nativeRook);
            const a=surface.get('a1').getBoundingClientRect(),b=surface.get('b1').getBoundingClientRect();
            nativeRook.style.transform=`translate(${b.x-a.x}px,${b.y-a.y}px) scale(1.12)`;
            await sendMove('a1b1',true);
            const r=nativeRook.getBoundingClientRect();
            if(game.initial!==lessonFen||mainMotion.tokens.a1!==nativeRook||nativeRook.classList.contains('drag')||nativeRook.style.transform||Math.abs(r.x+r.width/2-a.x-a.width/2)>1||Math.abs(r.y+r.height/2-a.y-a.height/2)>1)throw Error('Arraste rejeitado não voltou à origem no WebView2');
        }
        if(!document.querySelector('#taskNote').textContent.includes('Tente novamente'))throw Error('A aula não rejeitou o lance de teste');
        await sendMove('e1g1');await mainMotion.wait();
        if(!document.querySelector('#taskNote').textContent.includes('Objetivo cumprido')||mainMotion.tokens.g1?.dataset.flowSymbol!=='K'||mainMotion.tokens.f1?.dataset.flowSymbol!=='R')throw Error('Correção do arraste impediu o roque correto');
        flowNative.dragRecovery={rejectedLegalMoves:4,unchangedFen:true,svgIdentityPreserved:true,visualOriginVerified:true,correctCastleAccepted:true,input:'held SVG and real HTTP; physical mouse covered by browser integration'};
        const contextual=await api('mind',{cmd:'import',pgn:'[Event "Native contextual fixture"]\n1. f3 e5 2. g4 Qh4# 0-1'});
        const originalContext=await api('state?id='+contextual.id),contextHistory=JSON.stringify(originalContext.history);
        await api('mind',{cmd:'start',id:contextual.id,profile:'eco'});
        await MindReview.open(originalContext,3);
        await wait(()=>MindReview.state.r?.complete&&document.querySelector('#mindContextWindow')&&!document.querySelector('#mindContextWindow').disabled);
        document.querySelector('#mindContextWindow').click();selectNative('#mindContextLookback','2');document.querySelector('#mindContextStart').click();
        await wait(()=>game?.contextExercise?.origin_game===contextual.id&&canPlay());
        document.querySelector('#chessboard [data-square=f2]').click();document.querySelector('#chessboard [data-square=f3]').click();
        await wait(()=>game.contextExercise.phase==='decision'&&game.history.length===2&&canPlay());
        if(!document.querySelector('#contextPracticeInfo').textContent.includes('reencontrou')||!game.assisted)throw Error('Contexto nativo não reencontrou a decisão assistida');
        show(await api('finish',{id:game.id,revision:game.revision}));
        if(JSON.stringify((await api('state?id='+contextual.id)).history)!==contextHistory)throw Error('Contexto nativo modificou a partida original');
        flowNative.contextualExercise={origin:contextual.id,targetPly:3,startPly:1,historicalReply:true,assisted:true,originalPreserved:true};
        let fixture,solution,badMove;
        for(let n=0;n<8&&!badMove;n++){
            fixture=await api('tactic/start',{mode:'free',theme:'mateIn2',band:'easy'});
            const shown=await api('tactic/reveal',{token:fixture.token,revision:fixture.revision||0});solution=shown.solution;
            if(solution.length!==3)continue;
            const middle=await api('study',{fen:shown.fen,moves:solution.slice(0,2)});
            for(const u of middle.legal){const candidate=await api('study',{fen:middle.fen,moves:[u]});if(!candidate.history[0].san.endsWith('#')&&candidate.legal.length){badMove=u;break;}}
        }
        if(!badMove)throw Error('Fixture nativa de dois lances não encontrada');
        const practice=await api('tactic/start',{mode:'free',retry:true});displayAttempt(practice);
        await tacticAction('move',{uci:solution[0]});await mainMotion.wait();
        const retained=JSON.stringify(attempt.done),retainedFen=game.initial,retainedToken=attempt.token;
        const held=mainMotion.tokens[badMove.slice(0,2)];mainMotion.holdDrag(held);held.style.transform='translate(24px,12px)';
        await sendMove(badMove,true);await mainMotion.wait();
        await finishCoach();
        if(attempt.result!==null||attempt.gradedResult!=='wrong'||attempt.token!==retainedToken||JSON.stringify(attempt.done)!==retained||game.initial!==retainedFen||document.querySelector('#advance')||!canPlay()||held.classList.contains('drag')||held.style.transform||!document.querySelector('#puzzleNote').textContent.includes('mesma posição'))throw Error('Problema nativo perdeu o prefixo ou encerrou após o lance inadequado');
        await PuzzleCoach.chooser();document.querySelector('#puzzleCoachSelect').value='elena';document.querySelector('#puzzleCoachSelect').dispatchEvent(new Event('change'));document.querySelector('[data-coach-confirm]').click();
        await wait(()=>!document.querySelector('#puzzleCoachChooser')&&pref.mind?.coach==='elena');
        document.querySelector('[data-coach-show]').click();await wait(()=>PuzzleCoach.active&&PuzzleCoach.demonstration.index===0&&!document.querySelector('#puzzleCoachBoard').classList.contains('flowPresenting'));
        await new Promise(resolve=>setTimeout(resolve,1100));
        if(PuzzleCoach.demonstration.index!==0||document.querySelector('[data-coach-play]')||document.querySelector('[data-coach-prev]'))throw Error('Treinador avançou sem clique ou manteve reprodução automática');
        document.querySelector('[data-coach-next]').click();await wait(()=>PuzzleCoach.demonstration.index===1&&!document.querySelector('#puzzleCoachBoard').classList.contains('flowPresenting'));
        const expectedReply=attempt.feedback.steps[1].uci;
        if(document.querySelector('#puzzleCoachBoard [data-coach-arrow]')?.getAttribute('data-coach-arrow')!==expectedReply||canPlay()||game.initial!==retainedFen||JSON.stringify(attempt.done)!==retained||!attempt.feedback.plainWhy||!document.querySelector('.puzzleCoachCard').textContent.includes('Elena Voss'))throw Error('Treinador nativo não mostrou a resposta real na mesma tentativa');
        await new Promise(resolve=>setTimeout(resolve,1100));if(PuzzleCoach.demonstration.index!==1)throw Error('Treinador nativo não aguardou o próximo clique');
        await finishCoach();
        if(!canPlay()||game.initial!==retainedFen||JSON.stringify(attempt.done)!==retained||(await api('dashboard')).profile.mind.coach!=='elena')throw Error('Treinador nativo perdeu a escolha ou a posição ao retornar');
        flowNative.puzzleCoach={coach:'elena',selectionSaved:true,plainLanguage:true,replyArrow:true,hypotheticalOnly:true,correctPrefixPreserved:true,returnedToSameAttempt:true,manualAdvancement:true,waitedForClick:true,explicitReturn:true};
        await sendMove(solution[2]);await mainMotion.wait();
        if(attempt.result!=='solved'||JSON.stringify(attempt.done.slice(0,2))!==retained)throw Error('Retentativa nativa não concluiu a mesma combinação');
        flowNative.puzzleRetry={correctPrefixPreserved:true,wrongMoveReturned:true,feedbackPresent:true,noNextOnFailure:true,sameToken:true,completedAfterRetry:true,fixtureSolutionRevealedInSeparateAttempt:true};
        const ratingBefore=(await api('dashboard')).stats.rate;
        let rated=await api('tactic/start',{mode:'rated',theme:'mateIn1',band:'easy'});
        rated=await api('tactic/hint',{token:rated.token,revision:rated.revision||0});
        if(rated.delta!==-15||rated.ratingAfter!==ratingBefore-15||rated.result!==null)throw Error('Primeira dica nativa não descontou15 mantendo o problema aberto');
        rated=await api('tactic/hint',{token:rated.token,revision:rated.revision});
        if(rated.delta!==-15||rated.ratingAfter!==ratingBefore-15||rated.hint.length<4)throw Error('Dica repetida nativa alterou a penalidade');
        rated=await api('tactic/move',{token:rated.token,revision:rated.revision,uci:rated.hint});
        if(rated.result!=='solved'||rated.ratingAfter!==ratingBefore-15||(await api('dashboard')).stats.rate!==ratingBefore-15)throw Error('Conclusão assistida nativa ganhou pontos ou descontou novamente');
        flowNative.puzzleRating={firstHintMinus15:true,repeatedHintNoExtraLoss:true,keptOpen:true,assistedSolveNoGain:true};
        const skinPosition=game.initial,skinHistory=JSON.stringify(game.history),priorSkin=pref.pieces;
        let decodedSkins=0;
        for(const set of PieceSkins.sets){
            await savePrefs({pieces:set.id});await mainMotion.wait();
            if([...document.querySelectorAll('#chessboard .piece')].some(p=>p.dataset.pieceFamily!==set.id||!p.querySelector('image')))throw Error('Skin incompleta no tabuleiro nativo: '+set.id);
            let scale=null;
            for(const symbol of 'KQRBNPkqrbnp'){
                const image=new Image();image.src=PieceSkins.image(symbol,set.id);await image.decode();
                if(!image.naturalWidth||!image.naturalHeight)throw Error('Imagem nativa inválida: '+set.id+symbol);
                const template=document.createElement('template');template.innerHTML=piece(symbol,set.id);
                const node=template.content.querySelector('image'),w=+node.getAttribute('width'),h=+node.getAttribute('height'),x=+node.getAttribute('x'),y=+node.getAttribute('y'),ratio=w/image.naturalWidth;
                if(Math.abs(ratio-h/image.naturalHeight)>1e-8||Math.abs(x+w/2-32)>1e-6||Math.abs(y+h-64)>1e-6||x<-.000001||y<-.000001||(scale!==null&&Math.abs(scale-w)>1e-8))throw Error('Proporção nativa incorreta: '+set.id+symbol);
                scale=w;
                decodedSkins++;
            }
        }
        await savePrefs({pieces:priorSkin});
        if(game.initial!==skinPosition||JSON.stringify(game.history)!==skinHistory)throw Error('Troca de skin alterou a posição nativa');
        flowNative.pieceSkins={sets:PieceSkins.sets.length,decodedFiles:decodedSkins,allBoardPiecesMatched:true,positionPreserved:true,aspectAndScalePreserved:true};
        await savePrefs({pieces:'skin-traco-livre'});
        await studio5({...game,initial:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',history:[],mode:'local',local:true,result:'*',duration:0,names:{White:'Brancas',Black:'Negras'}},0);
        const studioCanvas=document.querySelector('.studio5 canvas'),studioContext=studioCanvas.getContext('2d'),studioW=studioCanvas.width,studioH=studioCanvas.height,studioSize=Math.floor(Math.min(studioW*.86,studioH*.68)/8)*8,studioCell=studioSize/8,studioX=(studioW-studioSize)/2,studioY=(studioH-studioSize)/2;
        for(const [c,r]of [[4,6],[6,7],[4,1]]){const bg=(r+c)%2?[84,128,120]:[226,235,225],data=studioContext.getImageData(Math.round(studioX+(c+.2)*studioCell),Math.round(studioY+(r+.2)*studioCell),Math.floor(.6*studioCell),Math.floor(.6*studioCell)).data;let painted=0;for(let i=0;i<data.length;i+=4)if(Math.abs(data[i]-bg[0])+Math.abs(data[i+1]-bg[1])+Math.abs(data[i+2]-bg[2])>15)painted++;if(painted<=20)throw Error('Peça ausente na exportação nativa do Studio');}
        document.querySelector('dialog.media5').close();await savePrefs({pieces:priorSkin});
        if(game.initial!==skinPosition||JSON.stringify(game.history)!==skinHistory)throw Error('Studio alterou a posição nativa');
        flowNative.studioSkins={skin:'skin-traco-livre',whitePawnPainted:true,whiteKnightPainted:true,blackPawnPainted:true,canvasReadable:true,positionPreserved:true};
        const originalBoard=pref.squares;let decodedBoards=0;
        for(const theme of BoardSkins.sets){
            await savePrefs({squares:theme.id});
            if(board.dataset.boardTheme!==theme.id||!board.style.backgroundImage.includes(theme.file))throw Error('Tabuleiro nativo não aplicou o tema: '+theme.id);
            for(const file of [theme.file,theme.thumbnail]){const image=new Image();image.src='/static/'+file;await image.decode();if(!image.naturalWidth||!image.naturalHeight)throw Error('Imagem de tabuleiro inválida');decodedBoards++;}
        }
        await savePrefs({squares:originalBoard});
        if(game.initial!==skinPosition||JSON.stringify(game.history)!==skinHistory)throw Error('Tema do tabuleiro alterou a posição');
        flowNative.boardSkins={sets:BoardSkins.sets.length,decodedFiles:decodedBoards,allApplied:true,positionPreserved:true,originalSelectionRestored:true};
        MindReview.stop();await refreshDashboard();
        await savePrefs({mind:{...(pref.mind||{}),labels:true,classificationsSide:'both',boardClassifications:true}});
        await openStudy(startFen);await wait(()=>!!document.querySelector('#analysisCoachCard'));
        if(document.querySelector('#chessboard .analysisGradeBadge'))throw Error('Análise nativa marcou posição sem lance');
        await studyMove('f2f3');await studyMove('e7e5');await studyMove('g2g4');
        await wait(()=>AnalysisCoach.entry?.stage==='refined'&&AnalysisCoach.entry?.visual?.primary_key==='blunder');
        await mainMotion.wait();await wait(()=>!!document.querySelector('#chessboard [data-square="g4"] .analysisGradeBadge'));
        if(!document.querySelector('#analysisCoachEvidence').textContent.includes('Capivarada')||AnalysisCoach.entry.visual.symbol!=='??')throw Error('Capivarada ausente da análise nativa');
        if(JSON.stringify((await api('state?id='+sourceGame.id)).history)!==sourceHistory)throw Error('Análise livre alterou a partida original');
        displayAttempt(rated);await new Promise(resolve=>setTimeout(resolve,200));
        if(document.querySelector('#analysisCoachCard,#chessboard .analysisGradeBadge'))throw Error('Qualidade de análise vazou para problema');
        flowNative.analysisCoach={initialUnmarked:true,freeAnalysis:true,boardCardMatch:true,capivarada:true,originalPreserved:true,puzzleExcluded:true};
        if(errors.length)throw Error(errors.join('; '));
        result = {status:'passed',version:'__CCL_APP_VERSION__',updateChannel,aurea,stability:{recoveredActions,mutatingRetries:false},flow:flowNative,rules:'mind-evidence-8',nativeExtensions,uiErrors:errors,title:document.title,bank:dash.bank,board:nativeBoard,moves:finished.history.map(m=>m.san),mind:{reviewed:evidence.length,perspective:evidence[0].perspective,learning:true,localVoices:window.speechSynthesis?.getVoices().filter(v=>v.localService).map(v=>({name:v.name,lang:v.lang}))||[]},webview:navigator.userAgent};
    } catch (error) { result = {status:'failed',error:String(error)}; }
    await fetch('/api/prefs',{method:'POST',headers:{'X-Chess-Lab':'1','Content-Type':'application/json'},body:JSON.stringify({__native_test:result})});
});
