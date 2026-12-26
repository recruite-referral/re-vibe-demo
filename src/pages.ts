import {lineup} from './lineup';
import {demoEndpoint} from './transport';
async function boot(){
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),8500);
  try{
    const response=await fetch(demoEndpoint,{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({cmd:'program'}),signal:abort.signal});
    if(!response.ok)throw new Error('offline');
    const result=await response.json();
    if(!Array.isArray(result.lineup)||!result.lineup.length||result.lineup.some((t:any)=>typeof t.name!=='string'||!Array.isArray(t.dancers)))throw new Error('lineup');
    lineup.splice(0,lineup.length,...result.lineup);
    const params=new URLSearchParams(location.search);
    const screen=params.get('screen')==='bingo'&&!params.has('ticket')&&!new URLSearchParams(location.hash.slice(1)).has('join');
    if(screen)await import('./screen');
    else await import('./main');
  }catch{
    const status=document.getElementById('start-status');
    if(status)status.textContent='デモに接続できませんでした。';
    document.getElementById('open-original')?.removeAttribute('hidden');
    document.getElementById('retry-start')?.removeAttribute('hidden');
  }finally{clearTimeout(timer)}
}
if(location.protocol!=='file:')void boot();
