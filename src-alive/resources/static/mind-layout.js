"use strict";
const MindLayout=(()=>{
  const q=s=>document.querySelector(s),panels=['mindCoachCard','mindGraph','mindReport','mindDetail'];let anchors=new Map(),saving=Promise.resolve(),saveVersion=0;
  function restore(){for(const [id,anchor]of anchors){const node=q('#'+id);if(node&&anchor.isConnected)anchor.after(node);}}
  function apply(){
    const s=MindReview.state,w=q('#mindWorkspace');if(!w)return;restore();const layout=s.prefs.panelLayout||{};q('#mindReport').classList.toggle('mindAboveBoard',layout.report==='above');
    if(layout.coach==='board')q('#mindPlayers').before(q('#mindCoachCard'));
    if(layout.report==='above')q('#mindPlayers').before(q('#mindReport'));else if(layout.report==='side')q('.mindSide').append(q('#mindReport'));
    if(layout.graph==='side')q('#mindDetail').before(q('#mindGraph'));
    if(layout.details==='before'&&q('#mindCoachCard').parentElement===q('.mindSide'))q('#mindCoachCard').before(q('#mindDetail'));
    w.dataset.density=['compact','spacious'].includes(s.prefs.density)?s.prefs.density:'comfortable';
    const width=Number(s.prefs.sideWidth);w.classList.toggle('mindCustomWidth',Number.isFinite(width)&&width>=310&&width<=720);w.style.setProperty('--mind-side',Math.max(310,Math.min(720,width||420))+'px');
  }
  function save(success='Organização salva.'){
    const ticket=++saveVersion,p=MindReview.state.prefs,patch={panelLayout:p.panelLayout||null,sideWidth:p.sideWidth??null,density:p.density||'comfortable'};if(typeof success!=='string')success='Organização salva.';
    if(q('#mindLayoutStatus'))q('#mindLayoutStatus').textContent='Salvando organização…';
    saving=saving.catch(()=>{}).then(()=>savePrefs({mind:{...pref.mind,...patch}})).then(()=>{if(ticket===saveVersion&&q('#mindLayoutStatus'))q('#mindLayoutStatus').textContent=success;});
    saving.catch(error=>{if(ticket===saveVersion&&q('#mindLayoutStatus'))q('#mindLayoutStatus').textContent='Não foi possível salvar a organização.';message(error.message);});return saving;
  }
  function controls(){
    if(!q('#mindWorkspace')||q('#mindLayoutControls'))return;anchors=new Map();for(const id of panels){const node=q('#'+id),anchor=document.createComment('MIND default '+id);node.before(anchor);anchors.set(id,anchor);}
    const s=MindReview.state,layout=s.prefs.panelLayout||{},box=document.createElement('fieldset'),storedWidth=Number(s.prefs.sideWidth),initialWidth=Number.isFinite(storedWidth)&&storedWidth>=310&&storedWidth<=720?storedWidth:420;box.id='mindLayoutControls';
    box.innerHTML='<legend>Organizar a revisão</legend><label>Densidade<select id="mindDensity"><option value="comfortable">Confortável (padrão)</option><option value="compact">Compacta</option><option value="spacious">Espaçosa</option></select></label><label>Largura do painel lateral<input id="mindSideWidth" type="range" min="310" max="720" step="10" value="'+initialWidth+'"><output id="mindSideWidthAt"></output></label><label>Treinador<select data-mpanel="coach"><option value="side">Painel lateral (padrão)</option><option value="board">Acima do tabuleiro</option></select></label><label>Gráfico<select data-mpanel="graph"><option value="board">Abaixo do tabuleiro (padrão)</option><option value="side">Painel lateral</option></select></label><label>Relatório<select data-mpanel="report"><option value="board">Abaixo do tabuleiro (padrão)</option><option value="above">Acima do tabuleiro</option><option value="side">Painel lateral</option></select></label><label>Detalhes na lateral<select data-mpanel="details"><option value="after">Ordem original (padrão)</option><option value="before">Antes do treinador, quando na lateral</option></select></label><button id="mindLayoutReset" type="button">Restaurar organização padrão</button><p id="mindLayoutStatus" role="status"></p>';
    q('#mindSize').closest('details').append(box);q('#mindDensity').value=s.prefs.density||'comfortable';
    const widthLabel=()=>{const value=Number(s.prefs.sideWidth);q('#mindSideWidthAt').textContent=Number.isFinite(value)&&value>=310&&value<=720?Math.round(value)+' px (ajustável à janela)':'Automática (padrão)';};widthLabel();
    q('#mindDensity').onchange=event=>{s.prefs.density=event.target.value;apply();save();};
    q('#mindSideWidth').oninput=event=>{s.prefs.sideWidth=+event.target.value;widthLabel();apply();};q('#mindSideWidth').onchange=save;
    box.querySelectorAll('[data-mpanel]').forEach(select=>{select.value=layout[select.dataset.mpanel]||(select.dataset.mpanel==='coach'?'side':select.dataset.mpanel==='details'?'after':'board');select.onchange=()=>{s.prefs.panelLayout={...s.prefs.panelLayout,[select.dataset.mpanel]:select.value};apply();save();};});
    q('#mindLayoutReset').onclick=()=>{delete s.prefs.panelLayout;delete s.prefs.sideWidth;delete s.prefs.density;q('#mindDensity').value='comfortable';q('#mindSideWidth').value=420;box.querySelectorAll('[data-mpanel]').forEach(select=>select.selectedIndex=0);apply();widthLabel();save('Organização padrão restaurada e salva.');};apply();
  }
  window.addEventListener('mind:open',controls);window.addEventListener('mind:stop',()=>anchors.clear());return {apply,flush:()=>saving};
})();
