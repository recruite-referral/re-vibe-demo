(() => {
  const input=new URLSearchParams(location.search);
  const ticket=input.get('ticket');
  const join=new URLSearchParams(location.hash.slice(1)).get('join');
  const query=new URLSearchParams({view:'demo'});
  const direct=new URL('https://re-vibe-demo.tsuguaki-toya.chatgpt.site/');
  if(ticket&&/^demo-invite-(?:[0-9]{3}-)?0[123]$/.test(ticket)){
    query.set('ticket',ticket);
    direct.searchParams.set('ticket',ticket);
    if(join&&/^[a-f0-9-]{36}\.[a-f0-9-]{36}$/.test(join))direct.hash='join='+join;
  }
  window.__REVIBE_CLOUD__=Object.freeze({environment:'test',ownerOnly:false,appUrl:new URL('./',location.href).href,rootUrl:'',query:query.toString()});
  // Keep the server's photo slots intact until event artwork is available.
  const logo='./media/logo.webp';
  window.__REVIBE_ASSETS__=Object.freeze({
    '/media/logo.webp':logo,
    '/media/live-stage.webp':logo,
    '/media/finale.webp':logo
  });
  document.addEventListener('DOMContentLoaded',()=>{
    const link=document.getElementById('open-original');
    if(link)link.href=direct.href;
    if(location.protocol==='file:'){
      const status=document.getElementById('start-status');
      if(status)status.textContent='ローカルから確認するときは公開デモを開いてください。';
      if(link)link.hidden=false;
    }
  });
  setTimeout(()=>{
    const status=document.getElementById('start-status');
    if(!status||location.protocol==='file:')return;
    document.getElementById('open-original')?.removeAttribute('hidden');
    document.getElementById('retry-start')?.removeAttribute('hidden');
  },9000);
})();
