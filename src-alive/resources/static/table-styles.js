"use strict";
// Drafts live in the existing FLOW quick settings and isolated preview. Apply
// writes one preference delta; the active game and application theme stay put.
const TableStyles=(()=>{
  const families=new Set(Object.keys(PieceSkins.labels));
  const characters={precise:'Preciso',tactile:'Tátil',expressive:'Expressivo'};
  const componentKeys=['squares','pieces','pack','motionCharacter','tableAmbience','pieceScale','shadows','edges','lightColor','darkColor','flowMotion'];
  const presets=[
    {id:'aurea',name:'Áurea',components:{squares:'aurea',pieces:'entalhe',pack:'standard',motionCharacter:'tactile',tableAmbience:'none'}},
    {id:'library',name:'Biblioteca',components:{squares:'aureaWalnut',pieces:'entalhe',pack:'marble',motionCharacter:'tactile',tableAmbience:'none'}},
    {id:'observatory',name:'Observatório',components:{squares:'midnight',pieces:'flat',pack:'metal',motionCharacter:'precise',tableAmbience:'none'}},
    {id:'club',name:'Clube',components:{squares:'green',pieces:'lab',pack:'standard',motionCharacter:'precise',tableAmbience:'none'}}
  ];
  let session=null,root=null;
  const components=o=>Object.fromEntries(componentKeys.map(k=>[k,o[k]??defaults[k]]));
  const combinations=()=>session?.combinations||pref.tableCombinations||[];
  const options=()=>session?{...pref,...session.draft}:pref;
  function refresh(){
    if(!root?.isConnected)return;
    const saved=root.querySelector('#tableSaved'),selection=session?.selection??pref.activeTable??'';
    saved.innerHTML='<option value="">Escolha uma combinação</option>'+combinations().map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
    saved.value=selection.startsWith('personal:')?selection.slice(9):'';
    root.querySelector('#tablePreset').value=presets.some(p=>p.id===selection)?selection:'';
    const chosen=combinations().find(c=>'personal:'+c.id===selection);
    root.querySelector('#tableRename').disabled=root.querySelector('#tableRemove').disabled=!chosen;
    root.querySelector('#tableApply').hidden=root.querySelector('#tableCancel').hidden=!session;
    root.dataset.preview=String(!!session);
    root.querySelector('#tableState').textContent=session?'Prévia: a partida e as preferências salvas continuam intactas. Aplicar confirma; Cancelar descarta.':'Componentes individuais são salvos imediatamente. Escolher uma mesa abre uma prévia antes de aplicar.';
    const o=options();
    for(const el of root.closest('#flowQuick').querySelectorAll('[data-quick]')){
      const value=o[el.dataset.quick];if(value===undefined)continue;
      if(el.type==='checkbox')el.checked=!!value;else el.value=String(value);
    }
    PieceSkins.refresh(root.closest('#flowQuick'));BoardSkins.refresh(root.closest('#flowQuick'));FlowUI.updatePreview();
  }
  function begin(values={},selection=pref.activeTable||''){
    session??={draft:{...pref},changed:new Set(),combinations:structuredClone(pref.tableCombinations||[]),selection};
    Object.assign(session.draft,values);for(const key of Object.keys(values))session.changed.add(key);
    session.selection=selection;refresh();
  }
  function cancel(){session=null;refresh();}
  function quickInput(key,value){
    if(!session)return false;
    session.draft[key]=value;session.changed.add(key);
    if(componentKeys.includes(key))session.selection='';refresh();return true;
  }
  async function apply(){
    if(!session)return;
    const draft=session,payload=Object.fromEntries([...draft.changed].map(k=>[k,draft.draft[k]]));
    Object.assign(payload,{tableCombinations:draft.combinations,activeTable:draft.selection});
    await FlowUI.save(payload,root.querySelector('#tableResult'));
    if(session===draft)session=null;refresh();
  }
  async function store(list,selection){
    if(session){session.combinations=list;session.selection=selection;refresh();}
    else {await FlowUI.save({tableCombinations:list,activeTable:selection},root.querySelector('#tableResult'));refresh();}
  }
  function name(){const value=root.querySelector('#tableName').value.trim();if(!value||value.length>40||/[\u0000-\u001f]/.test(value))throw Error('Use um nome de 1 a 40 caracteres.');return value;}
  async function saveNew(){
    const list=combinations();if(list.length>=16)throw Error('Limite de 16 combinações pessoais.');
    const output=root.querySelector('#tableResult');
    const item={id:crypto.randomUUID(),name:name(),components:components(options())};
    await store([...list,item],session?session.selection:pref.activeTable||'');
    output.textContent=session?'Combinação criada na prévia. Aplicar confirma todas as alterações.':'Combinação salva neste perfil.';
  }
  async function rename(){
    const id=root.querySelector('#tableSaved').value,item=combinations().find(c=>c.id===id);if(!item)return;
    await store(combinations().map(c=>c.id===id?{...c,name:name()}:c),session?.selection??pref.activeTable??'');
  }
  async function remove(){
    const id=root.querySelector('#tableSaved').value,selection=session?.selection??pref.activeTable??'';
    const output=root.querySelector('#tableResult');
    await store(combinations().filter(c=>c.id!==id),selection==='personal:'+id?'':selection);
    output.textContent='Combinação removida. Os componentes da mesa continuam como estão.';
  }
  function mount(host){
    session=null;root=document.createElement('section');root.className='tableEditor';
    root.innerHTML='<h3>Mesas e combinações</h3><p id="tableState"></p><div class="flowQuickGrid"><label>Mesas prontas<select id="tablePreset"><option value="">Escolha uma mesa</option>'+presets.map(p=>`<option value="${p.id}">${p.name}</option>`).join('')+'</select></label><label>Combinações pessoais<select id="tableSaved"></select></label></div><div class="flowPreviewActions"><button type="button" id="tablePreview">Experimentar componentes</button><button type="button" id="tableDefaults">Restaurar padrão da mesa</button><button type="button" class="primary" id="tableApply" hidden>Aplicar prévia</button><button type="button" id="tableCancel" hidden>Cancelar prévia</button></div><details><summary>Salvar e organizar combinações</summary><label>Nome<input id="tableName" maxlength="40" autocomplete="off"></label><div class="flowPreviewActions"><button type="button" id="tableSave">Salvar nova combinação</button><button type="button" id="tableRename">Renomear selecionada</button><button type="button" id="tableRemove">Remover selecionada</button></div></details><output id="tableResult" role="status"></output><p>Tema da aplicação e mesa são independentes. Volume, ritmo dos bots e força não são alterados pelas mesas prontas.</p>';
    host.querySelector('.flowQuickGrid').before(root);
    root.querySelector('#tablePreset').onchange=e=>{const p=presets.find(p=>p.id===e.target.value);if(p)begin(p.components,p.id);};
    root.querySelector('#tableSaved').onchange=e=>{const item=combinations().find(c=>c.id===e.target.value);if(item){root.querySelector('#tableName').value=item.name;begin(item.components,'personal:'+item.id);}};
    const actions={tablePreview:()=>begin(),tableDefaults:()=>begin(components(defaults),''),tableApply:apply,tableCancel:cancel,tableSave:saveNew,tableRename:rename,tableRemove:remove};
    root.addEventListener('click',async e=>{
      const id=e.target.closest('button')?.id,action=actions[id];if(!action)return;
      const section=root,buttons=[...root.closest('#flowQuick').querySelectorAll('button,input,select')];buttons.forEach(b=>b.disabled=true);
      try{await action();}catch(error){section.querySelector('#tableResult').textContent=error.message;}
      finally{buttons.forEach(b=>b.disabled=false);refresh();}
    });
    refresh();
  }
  function afterSave(delta){
    if(Object.hasOwn(delta,'tableAmbience')){
      $('#soundscape').value=pref.tableAmbience;
      if((ambient5?.mode||'none')!==pref.tableAmbience)ambience5(pref.tableAmbience);
    }
    refresh();
  }
  const priorApply=applyPrefs;
  const priorSavePreferences=savePrefs;
  savePrefs=function(delta){
    // Full settings and audio reset also edit components. An explicit table
    // application supplies its selection; an individual edit clears it.
    if(!Object.hasOwn(delta,'activeTable')&&componentKeys.some(k=>Object.hasOwn(delta,k)&&delta[k]!==pref[k]))delta={...delta,activeTable:''};
    return priorSavePreferences(delta);
  };
  applyPrefs=function(){
    const family=families.has(pref.pieces)?pref.pieces:'lab',changed=family!==activePieceFamily;
    activePieceFamily=family;priorApply();document.body.dataset.motionCharacter=pref.motionCharacter||'precise';
    for(const surface of ContextMotionEngine.boards)surface.syncStyle();
    BoardSkins.refreshMiniatures(pref.squares);
    if(changed){
      for(const surface of ContextMotionEngine.boards)surface.refreshAppearance();
      for(const svg of document.querySelectorAll('svg.piece[data-piece-symbol]')){
        if(svg.closest('#chessboard,#mindBoard,.flowPreview,#miniTheme,.pieceLibrary'))continue;
        const template=document.createElement('template');template.innerHTML=piece(svg.dataset.pieceSymbol,family);
        refreshPieceSVG(svg,template.content.firstElementChild);
      }
    }
  };
  $('#soundscape').addEventListener('change',()=>FlowUI.save({tableAmbience:$('#soundscape').value,activeTable:''}).catch(()=>{}));
  return {presets,pilot:presets[0],characters,componentKeys,previewOptions:options,mount,quickInput,afterSave,cancel,dispose(){session=null;root=null;},get previewing(){return !!session;},delta(key,value){return {[key]:value,...(componentKeys.includes(key)?{activeTable:''}:{})};}};
})();
