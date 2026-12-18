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
        result = {status:'passed',title:document.title,bank:dash.bank,board:document.querySelectorAll('.square').length,moves:game.history.map(m=>m.san),webview:navigator.userAgent};
    } catch (error) { result = {status:'failed',error:String(error)}; }
    await fetch('/api/prefs',{method:'POST',headers:{'X-Chess-Lab':'1','Content-Type':'application/json'},body:JSON.stringify({__native_test:result})});
});
