addEventListener('load',async()=>{
  const errors=[];addEventListener('error',e=>errors.push(e.message));addEventListener('unhandledrejection',e=>errors.push(String(e.reason)));
  const wait=async check=>{const end=Date.now()+25000;while(Date.now()<end){try{if(check())return;}catch{}await new Promise(r=>setTimeout(r,40));}throw Error('Interface de atualizações não ficou disponível.');};
  let report;
  try{
    await wait(()=>typeof CCLUpdates!=='undefined'&&CCLUpdates.status?.enabled&&typeof Aurea!=='undefined'&&!!dash);
    const status=await api('updates');
    if(status.currentVersion!=='__CCL_APP_VERSION__'||!['official','testing'].includes(status.channel)||status.appId!==('lab.chesscontext.alive'+(status.channel==='testing'?'.testing':''))||status.canInstall)throw Error('Canal, versão ou isolamento de homologação inválidos.');
    document.querySelector('#settings').click();await wait(()=>document.querySelector('#updatePanel')&&!document.querySelector('#updatePanel').hidden);
    if(!document.querySelector('[data-update-channel]').textContent.includes(status.channelLabel)||document.querySelectorAll('[data-aurea-category]').length!==10)throw Error('Painel de atualizações nativo incompleto.');
    document.querySelector('[data-aurea-category=board]').click();await wait(()=>document.querySelector('#updatePanel').hidden);
    document.querySelector('[data-aurea-category=general]').click();await wait(()=>!document.querySelector('#updatePanel').hidden);
    if(errors.length)throw Error(errors.join('; '));
    report={status:'passed',version:status.currentVersion,channel:status.channel,appId:status.appId,canInstall:false,panelVisible:true,existingCategories:10,errors,webview:navigator.userAgent};
  }catch(error){report={status:'failed',error:String(error),errors};}
  await api('prefs',{__native_update_test:report});
});
