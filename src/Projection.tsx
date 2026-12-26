import {useEffect,useRef,useState} from 'react';
import {ArrowsOutIcon as Expand} from '@phosphor-icons/react/dist/csr/ArrowsOut';
import {ArrowsInIcon as Shrink} from '@phosphor-icons/react/dist/csr/ArrowsIn';
import {SpeakerHighIcon as Speaker} from '@phosphor-icons/react/dist/csr/SpeakerHigh';
import {SpeakerSlashIcon as Quiet} from '@phosphor-icons/react/dist/csr/SpeakerSlash';
import {PlayIcon as Play} from '@phosphor-icons/react/dist/csr/Play';
import {StopIcon as Stop} from '@phosphor-icons/react/dist/csr/Stop';
import QRCode from 'qrcode';
import {nextTicket} from './practice';
import {practice,useLiveRoom} from './live-room';
import {drawLabel,roundWindow,stageStats} from './show';
import type {EventState} from './event-domain';
import './projection.css';

const numbers=Array.from({length:75},(_,i)=>i+1);
const padded=(value:number)=>String(value).padStart(2,'0');
const letters=[...'BINGO'];
const noMotion=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Short, non-musical mechanical clicks. Sound starts only after the operator enables it.
function tick(ctx:AudioContext|null,stop=false){
 if(!ctx||ctx.state!=='running')return;
 const length=stop?.21:.033;
 const sample=ctx.createBuffer(1,Math.floor(ctx.sampleRate*length),ctx.sampleRate);
 const data=sample.getChannelData(0);
 for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.exp(-7*i/data.length)*(stop?.66:.23);
 const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
 src.buffer=sample;filter.type='bandpass';filter.frequency.value=stop?580:2700;filter.Q.value=stop?.65:1.4;
 src.connect(filter).connect(ctx.destination);src.start();
}
function Digits({latest,rolling,remaining,sound}:{latest?:number,rolling:boolean,remaining:number[],sound:AudioContext|null}){
 const [preview,setPreview]=useState<number>();
 const list=remaining.join(',');
 useEffect(()=>{
   if(!rolling){setPreview(undefined);return}
   let index=0;
   const balls=list.split(',').map(Number);
   const timer=setInterval(()=>{
     index=(index+1)%balls.length;
     if(!noMotion())setPreview(balls[index]);
     tick(sound);
   },110);
   return()=>clearInterval(timer);
 },[rolling,list,sound]);
 const shown=rolling?preview:latest;
 return <div className={'rv-disc'+(rolling?' spinning':'')} aria-hidden="true">
   <div className="rv-vinyl"><i/><i/><i/></div>
   <div className="rv-label" key={latest??'idle'}>
     <div className="rv-letters">{letters.map(l=><span key={l} className={!rolling&&latest&&drawLabel(latest)===l?'lit':''}>{l}</span>)}</div>
     <strong>{shown?padded(shown):'––'}</strong>
     <i className="rv-bars">{[1,3,5,2,4,7,3,6,4,2,5,3,1].map((v,i)=><b key={i} style={{height:(v*13)+'%'}}/>)}</i>
   </div>
 </div>
}
function Join({url,count,players}:{url:string,count:number,players:number}){
 const [src,setSrc]=useState('');
 const [copied,setCopied]=useState('');
 useEffect(()=>{
   let active=true;
   if(url)QRCode.toDataURL(url,{margin:4,width:780,errorCorrectionLevel:'M'}).then(data=>{if(active)setSrc(data)}).catch(()=>{if(active)setCopied('QRを表示できません。参加リンクを使ってください。')});
   return ()=>{active=false};
 },[url]);
 async function copy(){
   try{await navigator.clipboard.writeText(url);setCopied('参加リンクをコピーしました')}
   catch{setCopied('下のリンクを長押ししてコピーできます')}
 }
 return <div className="rv-join">
   <div className="rv-qr">{src?<img width="600" height="600" src={src} alt="スマホ用ビンゴ参加QR"/>:<strong>{url?'準備中…':'配布済み'}</strong>}</div>
   <div><small>{practice?'練習用ビンゴ':'イベントデモ'}　 /　{players}人参加</small>
     <h2 id="rv-dialog-title">スマホで参加</h2>
     {url?<><p>カメラで読み取り、{practice?'「カードを受け取る」':'「デモ来場者で受け取る」'}をタップ。</p>
       <p>1人が受け取ると次のQRに切り替わります。残り{count}枚です。</p>
       <button onClick={copy}>参加リンクをコピー</button>
       <a target="_blank" rel="noopener noreferrer" href={url}>参加画面を開く ↗</a>
       <p role="status">{copied}</p>
     </>:<p>{practice?'3枚の配布が完了しました。受け取ったカードから遊べます。':'この出演者の3枚を配布しました。配布元の出演者を切り替えると別のQRを表示できます。'}</p>}
   </div>
 </div>
}

export function Projection(){
 const [panel,setPanel]=useState<'join'|'claims'|'reset'|null>(null);
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
    if(panel&&!dialog.current?.open)dialog.current?.showModal();
    if(!panel&&dialog.current?.open)dialog.current.close();
 },[panel]);

 const [state,setState]=useState<EventState>();
 const [notice,notify]=useState('');
 const [playing,setPlaying]=useState(false);
 const [full,setFull]=useState(!!document.fullscreenElement);
 const [sound,setSound]=useState(false);
 const [displayOnly,setDisplayOnly]=useState(false);
 const audio=useRef<AudioContext|null>(null);
 const last=useRef<string|undefined>(undefined);
 const lastClick=useRef(0);
 const room=useLiveRoom(reply=>{
   const s=reply.state;
   if(!s)return;
   const history=s.drawn.join(',');
   if(last.current!==history||s.settings.phase!=='bingo')setPlaying(false);
   if(last.current!==undefined&&last.current!==history&&s.settings.phase==='bingo')tick(audio.current);
   last.current=history;
   setState(s);
 },notify);
 const draws=state?.drawn??[], latest=draws.at(-1);
 const hits=new Set(draws);
 const remaining=numbers.filter(n=>!hits.has(n));
 const stats=state?stageStats(state):null;
 const slot=state?nextTicket(state,room.links,practice,location.href):null;
 const pending=state?.claims.filter(c=>c.status==='pending')??[];
 const live=state?.settings.phase==='bingo';
 const rolling=live&&(playing||room.busy==='draw');
 const done=!remaining.length;
 const connected=room.ready&&!!state&&!room.problem;
 const blocked=!!room.busy||!connected||done;
 const phase=room.problem?'再接続中':!connected?'接続中':done?'抽選終了':rolling?'抽選中':live?'ビンゴ開催中':'開始前';
 useEffect(()=>{
   document.title='RE:VIBE ｜ BINGO LIVE';
   const change=()=>setFull(!!document.fullscreenElement);
   document.addEventListener('fullscreenchange',change);
   return()=>{document.removeEventListener('fullscreenchange',change);void audio.current?.close();};
 },[]);
 useEffect(()=>{if(!notice)return;const timeout=setTimeout(()=>notify(''),4600);return()=>clearTimeout(timeout)},[notice]);
 async function toggleFull(){
   try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
   catch{notify('ブラウザのメニューから全画面表示を選んでください')}
 }
 async function toggleSound(){
   try{
     if(sound){await audio.current?.suspend();setSound(false);return}
     const ctx=audio.current??new AudioContext();
     audio.current=ctx;await ctx.resume();setSound(true);tick(ctx);
   }catch{notify('この端末では効果音を再生できません')}
 }
 function advance(){
   if(blocked||displayOnly||!state||performance.now()-lastClick.current<320)return;
   lastClick.current=performance.now();
   const actor=state.activePerformer||'cast-1';
   if(!live){void room.send('scene',{actor,patch:{phase:'bingo'}});return}
   if(!playing){setPlaying(true);return}
   setPlaying(false);
   void room.send('draw',{actor});
 }
 const toggleView=()=>{if(!rolling)setDisplayOnly(v=>!v)};
 useEffect(()=>{
   const key=(e:KeyboardEvent)=>{
     if(panel||e.metaKey||e.altKey||e.ctrlKey||e.isComposing)return;
     if(e.code==='Space'){
       if(e.target instanceof HTMLElement && e.target.matches('button:not(.rv-draw):focus-visible'))return;
       e.preventDefault();if(!e.repeat)advance();
     }else if(e.key.toLowerCase()==='f'&&!e.repeat){e.preventDefault();void toggleFull()}
     else if(e.key.toLowerCase()==='h'&&!e.repeat)toggleView();
     else if(e.key==='Escape'&&!room.busy){setPlaying(false);setDisplayOnly(false)}
   };
   window.addEventListener('keydown',key);
   return()=>window.removeEventListener('keydown',key);
 });
 const action=!connected?'接続中…':done?'全75球の抽選終了':room.busy==='scene'?'切り替え中…':!live?'ビンゴを開始':room.busy==='draw'?'番号を確定中…':playing?'ストップ':'抽選スタート';
 const recent=roundWindow(draws);
 return <main className={'rv-stage'+(displayOnly?' rv-watch':'')+(rolling?' is-rolling':'')}>
  <header className="rv-top">
    <img src="./media/logo.webp" alt="RE:VIBE"/>
    <h1>BINGO<span>{practice?' DEMO':' LIVE'}</span></h1>
    <div className="rv-tools">
      <span className={'rv-sync'+(!connected?' offline':'')} role="status">{phase}</span>
      <button className="rv-view rv-join-button" disabled={rolling||!connected} onClick={()=>setPanel('join')}>参加QR</button>
      <button className={'rv-view rv-claims'+(pending.length?' waiting':'')} disabled={rolling||!connected} onClick={()=>setPanel('claims')}>申告 {pending.length}</button>
      <button className="rv-view rv-view-toggle" disabled={rolling} aria-pressed={displayOnly} onClick={toggleView} title="H キーで切り替え">{displayOnly?'操作を表示':'観覧モード'}</button>
      <button aria-label={sound?'効果音をオフ':'効果音をオン'} aria-pressed={sound} onClick={()=>void toggleSound()}>{sound?<Speaker/>:<Quiet/>}</button>
      <button aria-label={full?'全画面を解除':'全画面表示'} onClick={()=>void toggleFull()} title="全画面表示 (F)">{full?<Shrink/>:<Expand/>}</button>
    </div>
  </header>
  <section className="rv-show">
    <div className="rv-machine">
      <div className="rv-call"><span>{live?(!draws.length&&!rolling?'最初の1球':('第'+padded(draws.length+(rolling?1:0))+'回')):draws.length?'前回までの結果':'抽選をお待ちください'}</span></div>
      <Digits latest={latest} rolling={rolling} remaining={remaining} sound={sound?audio.current:null}/>
      <span className="sr-only" aria-live="polite">{rolling?'抽選中':latest?'第'+draws.length+'回、'+drawLabel(latest)+'の'+latest+'番':'抽選前'}</span>
      <div className="rv-start">
       {displayOnly?<div className="rv-watching">会場スクリーン</div>:<>
        <button onClick={advance} className="rv-draw" disabled={blocked}>
          {rolling?<Stop weight="fill"/>:<Play weight="fill"/>}<span>{action}</span>
        </button>
        <p className="rv-hint">{!connected?'接続を確認しています':done?'すべての番号が出ました':!live?'来場者の画面をビンゴに切り替えます':<><kbd>SPACE</kbd>{playing?' で止める':' でスタート'} <kbd>F</kbd> 全画面</>}</p>
       </>}
      </div>
    </div>
    <div className="rv-results">
      <div className="rv-board-top"><h2>抽選結果</h2><div><b>{connected||state?padded(draws.length):'–'}</b> / 75 <span>球</span></div></div>
      <div className="rv-board" aria-label="すべての番号">
        {letters.map((letter,i)=><div key={letter} className="rv-line">
          <span className="rv-group">{letter}</span>
          {numbers.slice(i*15,(i+1)*15).map(n=><span key={n} aria-label={n+'番'+(latest===n?' 最新':hits.has(n)?' 抽選済み':' 未抽選')} className={latest===n?'rv-picked':hits.has(n)?'rv-hit':''}>{padded(n)}</span>)}
        </div>)}
      </div>
      <div className="rv-history"><h2>直前の5球</h2>{Array.from({length:5},(_,index)=>
        <div className="rv-past" key={index}>{recent[index]?padded(recent[index]):'–'}</div>)}</div>
    </div>
  </section>
  <footer className="rv-stats">
    <div>{practice?'参加者（司会含む）':'参加者'}<strong>{stats?.players??'–'}</strong>人</div>
    <div>リーチ<strong>{stats?.reach??'–'}</strong>人</div>
    <div>ビンゴ<strong>{stats?.bingo??'–'}</strong>人</div>
    <div>当選確定<strong>{stats?.confirmed??'–'}</strong> / 4人</div>
  </footer>
  <dialog ref={dialog} className="rv-dialog" aria-labelledby="rv-dialog-title" onClose={()=>setPanel(null)}>
    <button className="rv-close" onClick={()=>setPanel(null)}>閉じる</button>
    {panel==='join'?<Join key={slot?.url??'none'} url={slot?.url??''} count={slot?.remaining??0} players={stats?.players??0}/>:null}
    {panel==='claims'&&state?<div className="rv-review">
      <h2 id="rv-dialog-title">ビンゴの申告</h2>
      <p>当選確定 {stats?.confirmed} / 4人</p>
      {!state.claims.length?<p>スマホでビンゴを申告すると、ここに表示されます。</p>:null}
      {state.claims.map(c=><div className="rv-claim" key={c.personId}>
        <strong>{c.nickname}</strong>
        {c.status==='confirmed'?<span>当選確定</span>:<button disabled={!!room.busy||(stats?.confirmed??0)>=4}
         onClick={()=>void room.send('confirm',{actor:state.activePerformer||'cast-1',winner:c.personId})}>当選を確定</button>}
      </div>)}
      {practice?<><a href="./?play=bingo" target="_blank" rel="noopener noreferrer">司会のカードを開く ↗</a>
       <button className="rv-reset" onClick={()=>setPanel('reset')}>0球からやり直す</button></>:null}
     </div>:null}
    {panel==='reset'&&practice?<div className="rv-review">
      <h2 id="rv-dialog-title">練習をやり直しますか？</h2>
      <p>練習用のカードと参加QRが無効になります。イベントのチケットと感想は残ります。</p>
      <button disabled={!!room.busy} onClick={()=>void room.send('reset',{actor:state?.activePerformer||'cast-1'},()=>{setPanel(null);notify('0球に戻しました。新しい参加QRを開けます')})}>練習をリセットする</button>
     </div>:null}
    {panel&&(room.problem||notice)?<p role="alert">{room.problem||notice}</p>:null}
  </dialog>
  {(room.problem||notice)&&<div className="rv-notice" role="alert">{room.problem||notice}</div>}
 </main>
}
