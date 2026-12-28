"use strict";
const CCLUpdates=(()=>{
  let status=null,panel=null,timer=null,observer=null,requesting=false,acting=false,generation=0,localError='',notice='';
  const active=new Set(['checking','downloading','installing']);
  const labels={idle:'Consulte seu canal para procurar uma atualização.',checking:'Consultando o canal…',latest:'Você está na versão mais recente deste canal.',available:'Uma nova versão está disponível.',downloading:'Baixando e verificando a assinatura…',ready:'Atualização verificada e pronta para aplicar.',installing:'Aplicando a atualização. O programa será reaberto.',error:'Não foi possível concluir a atualização.',unavailable:'Atualizações pelo programa estão disponíveis na edição Windows.'};
  const bytes=n=>(Number(n||0)/1048576).toLocaleString('pt-BR',{maximumFractionDigits:1})+' MB';
  function identity(){
    if(!status?.enabled)return;
    document.body.dataset.updateChannel=status.channel;
    const foot=document.querySelector('.navfoot');if(foot)foot.textContent=`${status.currentVersion} AUREA · ${status.channelLabel.toUpperCase()}`;
    const mark=document.querySelector('.aureaWordmark small');if(mark)mark.textContent=`AUREA · ${status.currentVersion}${status.channel==='testing'?' · TESTES':''}`;
    document.title=`Chess Context Lab — ${status.currentVersion} AUREA · ${status.channelLabel}`;
  }
  function paint(){
    identity();if(!panel?.isConnected)return;
    const s=status||{enabled:false,phase:'unavailable'},pending=active.has(s.phase);
    panel.dataset.phase=s.phase;
    panel.querySelector('[data-update-channel]').textContent=s.enabled?`Canal ${s.channelLabel} · versão ${s.currentVersion}`:'Edição para navegador';
    panel.querySelector('[data-update-description]').textContent=s.channel==='testing'?'Esta cópia recebe as versões experimentais. Seus dados ficam separados da instalação oficial.':'O canal oficial recebe somente as versões aprovadas após os testes.';
    panel.querySelector('[data-update-status]').textContent=localError||s.lastError||labels[s.phase]||labels.idle;
    panel.querySelector('[data-update-version]').textContent=s.availableVersion?`Nova versão: ${s.availableVersion}`:'';
    panel.querySelector('[data-update-notes]').textContent=s.notes||'';
    const progress=panel.querySelector('progress');progress.hidden=s.phase!=='downloading';
    if(s.total){progress.max=s.total;progress.value=s.downloaded||0;}else progress.removeAttribute('value');
    panel.querySelector('[data-update-progress]').textContent=s.phase==='downloading'?`${bytes(s.downloaded)}${s.total?' de '+bytes(s.total):''}`:'';
    const check=panel.querySelector('[data-update-check]'),download=panel.querySelector('[data-update-download]'),install=panel.querySelector('[data-update-install]');
    check.disabled=!s.enabled||pending;download.hidden=s.phase!=='available';download.disabled=pending;install.hidden=s.phase!=='ready';install.disabled=pending||s.canInstall===false;
    panel.querySelector('[data-update-portable]').hidden=!s.enabled||s.canInstall!==false;
    panel.querySelector('[data-update-backup]').textContent=s.phase==='ready'?'Ao aplicar, será criado um backup dos seus dados antes da reinicialização.':'';
    if(s.lastInstall?.to&&s.lastInstall.to===s.currentVersion)panel.querySelector('[data-update-backup]').textContent=`Atualização concluída. Backup preservado: ${s.lastInstall.backup}`;
  }
  async function refresh(){
    if(requesting||acting)return status;requesting=true;const ticket=generation;
    try{const fresh=await api('updates');if(ticket===generation){status=fresh;paint();}return status;}catch(error){if(panel?.isConnected&&ticket===generation&&status?.phase!=='installing')panel.querySelector('[data-update-status]').textContent=error.message;return status;}finally{requesting=false;}
  }
  async function action(cmd){
    if(acting||active.has(status?.phase))return;
    acting=true;generation++;localError='';
    try{
      const button=panel?.querySelector(`[data-update-${cmd==='check'?'check':cmd==='download'?'download':'install'}]`);if(button)button.disabled=true;
      status=await api('updates',{cmd});paint();
    }catch(error){localError=error.message;paint();}finally{acting=false;}
  }
  function dispose(){clearInterval(timer);timer=null;observer?.disconnect();observer=null;panel=null;}
  function mount(){
    dispose();localError='';const root=document.querySelector('#preferences');if(!root)return;
    root.querySelector('#updatePanel')?.remove();panel=document.createElement('section');panel.id='updatePanel';panel.className='updatePanel';
    panel.innerHTML='<h3>Atualizações</h3><b data-update-channel></b><p data-update-description></p><p role="status" aria-live="polite" data-update-status></p><p data-update-version></p><p class="updateNotes" data-update-notes></p><progress aria-label="Download da atualização" hidden></progress><small data-update-progress></small><div class="updateActions"><button type="button" class="soft" data-update-check>Verificar atualizações</button><button type="button" class="primary" data-update-download hidden>Baixar atualização</button><button type="button" class="primary" data-update-install hidden>Aplicar e reiniciar</button></div><small data-update-backup></small><p data-update-portable hidden>Execute a edição instalada do Windows para aplicar a atualização automaticamente.</p><p>As duas cópias usam canais e perfis separados. Uma versão de Testes só passa ao Oficial após aprovação.</p>';
    root.insertBefore(panel,document.querySelector('#savePrefs'));
    panel.querySelector('[data-update-check]').onclick=()=>action('check');panel.querySelector('[data-update-download]').onclick=()=>action('download');
    panel.querySelector('[data-update-install]').onclick=()=>confirmAction('Aplicar atualização?',`O programa criará um backup e reiniciará no canal ${status?.channelLabel||''}. Conclua ou encerre qualquer partida antes de continuar.`,'Atualizar',()=>action('install'));
    const nav=document.querySelector('#aureaSettingsNav')||document.querySelector('[data-aurea-category]')?.parentElement;
    const visibility=()=>{if(panel)panel.hidden=!!nav&&nav.querySelector('[aria-pressed=true]')?.dataset.aureaCategory!=='general';};
    if(nav){observer=new MutationObserver(visibility);observer.observe(nav,{attributes:true,attributeFilter:['aria-pressed'],subtree:true});}visibility();paint();refresh();
    timer=setInterval(()=>{if(document.querySelector('#settingsModal')?.open)refresh();},700);
  }
  const original=buildPrefs;buildPrefs=function(...args){const result=original(...args);mount();return result;};
  document.querySelector('#settingsModal').addEventListener('close',dispose);
  addEventListener('load',()=>{refresh();setTimeout(async()=>{await refresh();if(status?.phase==='available'&&notice!==status.availableVersion){notice=status.availableVersion;message(`Versão ${status.availableVersion} disponível. Veja Atualizações nas configurações.`);}},9000);});
  return {refresh,get status(){return status;}};
})();
