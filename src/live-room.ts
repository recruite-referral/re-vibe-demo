import {practiceState,nextPracticeAction} from './practice';
import {isBingo} from './event-domain';
import {demoEndpoint} from './transport';
import {useEffect,useRef,useState} from 'react';
import type {EventState,Ticket} from './event-domain';
type Reply={rev:number,state?:EventState,personId?:string,links?:string[],same?:boolean,available?:boolean,offer?:Ticket,sender?:string,error?:string};
type Command=Record<string,unknown>;
const query=new URLSearchParams(location.search);
export const practice=query.get('play')==='bingo';
const channel=practice?'re-vibe-demo:practice':'re-vibe-demo';
const invite=new URLSearchParams(location.hash.slice(1)).get('join');
export const invited=query.has('ticket')||!!invite;
const slot=Number(query.get('ticket')?.slice(-1));
function getId(key:string){
 const id=crypto.randomUUID();
 try{const found=localStorage.getItem(key);if(found&&/^[a-f0-9-]{36}$/.test(found))return found;localStorage.setItem(key,id)}catch{/* some in-app browsers disable storage */}
 return id;
}
// Navigating between two issues of the same numbered ticket can be hash-only.
window.addEventListener('hashchange',()=>{
 if(new URLSearchParams(location.hash.slice(1)).get('join')!==invite)location.reload();
});
const identity=invited?{invite,slot,device:getId('re-vibe-demo:device:1')}:{owner:getId(channel+':host:1')};
async function exchange(body:Command):Promise<Reply>{
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),9000);
 try{
  const response=await fetch(demoEndpoint,{method:'POST',cache:'no-store',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,...identity}),signal:abort.signal});
  const data=await response.json() as Reply;
  if(!response.ok||data.error)throw Object.assign(new Error(data.error||'接続できませんでした'),{code:response.status});
  return data;
 }finally{clearTimeout(timer)}
}
export function useLiveRoom(onChange:(r:Reply,first:boolean)=>void,notify:(s:string)=>void){
 const [offer,setOffer]=useState<Ticket>(),[sender,setSender]=useState('');
 const latest=useRef(onChange);latest.current=onChange;
 const [links,setLinks]=useState<string[]>([]),[ready,setReady]=useState(false),[problem,setProblem]=useState(''),[busy,setBusy]=useState(''),[ended,setEnded]=useState('');
 const raw=useRef<EventState|null>(null);
 const wire=useRef<BroadcastChannel|null>(null),drawn=useRef('');
 const rev=useRef(0),pending=useRef(false),reading=useRef(false),alive=useRef(false),endedRef=useRef(false);
 const accept=(r:Reply)=>{
   if(!alive.current||endedRef.current||r.rev<rev.current)return;
   setProblem('');setReady(true);if(r.same)return;
   if(r.offer){setOffer(r.offer);setSender(r.sender||'出演者')}
   const first=rev.current===0;
   if(r.state){
     const visible=practice?practiceState(r.state):r.state;
     raw.current=r.state;
     drawn.current=visible.drawn.join(',');
     r={...r,state:visible};
   }
   rev.current=r.rev;if(r.links)setLinks(r.links);latest.current(r,first)
 };
 const fail=(e:any)=>{
   const message=e.code?e.message:'通信を確認してください。自動で再接続します。';
   if(invited&&(e.code===410||e.code===409&&e.message.includes('受取済み')||e.code===403&&e.message.includes('URL'))){setEnded(message);endedRef.current=true;}
   else if(!e.code||e.code>=500)setProblem(message);
   return message;
 };
 const refresh=async()=>{
   if(reading.current||document.hidden||endedRef.current)return;
   if(invited&&(!invite||![1,2,3].includes(slot))){endedRef.current=true;setEnded('以前のデモ券です。出演者の画面で新しいQRを開いてください。');return}
   reading.current=true;
   try{accept(await exchange({cmd:rev.current?'read':'open',rev:rev.current}))}catch(e:any){
    if(!invited&&e.code===410){rev.current=0;setReady(false);setLinks([])}else fail(e)
   }finally{reading.current=false}
 };
 useEffect(()=>{
  alive.current=true;void refresh();
  const interval=setInterval(refresh,2300);
  const wake=()=>{void refresh()};
  // Other tabs get a wake-up only. No tickets, room keys or attendee data cross the channel.
  if(!invited&&typeof BroadcastChannel!=='undefined'){
   wire.current=new BroadcastChannel(channel+':updated');
   wire.current.onmessage=wake;
  }
  document.addEventListener('visibilitychange',wake);window.addEventListener('online',wake);window.addEventListener('pageshow',wake);
  return()=>{wire.current?.close();wire.current=null;alive.current=false;clearInterval(interval);document.removeEventListener('visibilitychange',wake);window.removeEventListener('online',wake);window.removeEventListener('pageshow',wake)}
 },[]);
 async function send(cmd:string,fields:Command={},done?:(r:Reply)=>void){
  if(pending.current)return;
  if(!ready){notify('接続中です。もう一度お試しください。');return}
  pending.current=true;setBusy(cmd);
  const payload={...fields,first:links[0],cmd,op:crypto.randomUUID()};
  try{
    const previousDraw=drawn.current;
    const commit=async()=>{
      if(cmd==='draw'){
        const fresh=await exchange({cmd:'read',rev:rev.current});
        accept(fresh);
        if(previousDraw!==drawn.current||fresh.state&&fresh.state.settings.phase!=='bingo'){
          notify('進行が変わったため最新の結果を表示しました');return;
        }
      }
      let command:Command=payload;
      if(practice&&raw.current){
        const visible=practiceState(raw.current);
        if(cmd==='draw'){
          if(visible.drawn.length>=75||visible.settings.phase!=='bingo')return;
          command={...payload,...nextPracticeAction(raw.current)};
        }
        if(cmd==='bingo'||cmd==='confirm'){
          const id=String(cmd==='confirm'?fields.winner:fields.actor);
          const card=visible.cards[id];
          if(!card||!isBingo(card,visible.drawn)){notify('まだビンゴになっていません');return}
        }
      }
      let result:Reply;
      try{result=await exchange(command)}catch(e:any){if(e.code&&e.code<500)throw e;result=await exchange(command)}
      accept(result);wire.current?.postMessage('refresh');done?.(result);
    };
    if(cmd==='draw'&&navigator.locks){
      await navigator.locks.request(channel+':draw',{ifAvailable:true},async lock=>{
        if(!lock){notify('別の画面で抽選中です');void refresh();return}
        await commit();
      });
    }else await commit();
  }catch(e){notify(fail(e));void refresh()}finally{pending.current=false;setBusy('')}
 }
 return {ready,problem,busy,links,send,refresh,ended,invited,slot,offer,sender};
}
