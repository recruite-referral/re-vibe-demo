import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import { ArrowRightIcon as Arrow } from '@phosphor-icons/react/dist/csr/ArrowRight';
import { ArrowLeftIcon as Back } from '@phosphor-icons/react/dist/csr/ArrowLeft';
import { QrCodeIcon as Qr } from '@phosphor-icons/react/dist/csr/QrCode';
import { PlayIcon as Play } from '@phosphor-icons/react/dist/csr/Play';
import { CalendarBlankIcon as Calendar } from '@phosphor-icons/react/dist/csr/CalendarBlank';
import { UserCircleIcon as User } from '@phosphor-icons/react/dist/csr/UserCircle';
import { HandsClappingIcon as Clap } from '@phosphor-icons/react/dist/csr/HandsClapping';
import { LockSimpleIcon as Lock } from '@phosphor-icons/react/dist/csr/LockSimple';
import { CopyIcon as Copy } from '@phosphor-icons/react/dist/csr/Copy';
import { PencilSimpleIcon as Pencil } from '@phosphor-icons/react/dist/csr/PencilSimple';
import { MusicNotesIcon as Music } from '@phosphor-icons/react/dist/csr/MusicNotes';
import { CameraIcon as Camera } from '@phosphor-icons/react/dist/csr/Camera';
import { CheckCircleIcon as Done } from '@phosphor-icons/react/dist/csr/CheckCircle';
import { CheckIcon as Check } from '@phosphor-icons/react/dist/csr/Check';
import { EyeIcon as Eye } from '@phosphor-icons/react/dist/csr/Eye';
import { SmileyIcon as Smile } from '@phosphor-icons/react/dist/csr/Smiley';
import { SmileySadIcon as Sad } from '@phosphor-icons/react/dist/csr/SmileySad';
import { SmileyMehIcon as Meh } from '@phosphor-icons/react/dist/csr/SmileyMeh';
import { SmileyWinkIcon as Wink } from '@phosphor-icons/react/dist/csr/SmileyWink';
import { GridNineIcon as Grid } from '@phosphor-icons/react/dist/csr/GridNine';
import { FlagCheckeredIcon as Flag } from '@phosphor-icons/react/dist/csr/FlagCheckered';
import { ChatCircleIcon as Chat } from '@phosphor-icons/react/dist/csr/ChatCircle';
import { ImageIcon as Photo } from '@phosphor-icons/react/dist/csr/Image';
import { ClipboardTextIcon as Clipboard } from '@phosphor-icons/react/dist/csr/ClipboardText';
import { BottomSheet, KeyboardInput, KeyboardTextarea, MobileScroll, useKeyboard, useKeyboardInsets, useMobileDevice, useScreenPortal } from './mobile';
import { seedState, personFor, ticketsFor, ticketStatus, checkIn, findTicket, claimTicket, addFeedback, visibleFeedback, saveSurvey, bingoClaim, isBingo, drawNext, confirmWinner, CARD, GUEST_ID, PERFORMER_ID, type Role, type Phase, type EventState, type Team, type Person } from './event-domain';
import {participantMode,readAuth,writeAuth,type ParticipantAuth} from './participant-auth';
import { passwordHash } from './demo-password';
import {cloudEnabled,cloudCall,cloudUpload,useCloudState,type CloudFile} from './cloud-sync';
import {DriveImage} from './DriveImage';
import {GoogleFileField} from './GoogleFileField';
import {isDemo,freshDemo,sampleReceipt,inviteLink} from './rehearsal';
import {invited,practice,useLiveRoom} from './live-room';
import {lineup} from './lineup';
import './prototype.css';
import {type Notes,readMarks,toggleMark} from './card-marks';
import {chooseRecipient,teamLine,countMissing} from './show';
import './instant.css';
const demo=isDemo();

type Page='cast'|'live'|'program'|'team'|'my'|'ticket'|'claim'|'login'|'bingo'|'survey'|'album'|'editor'|'reception'|'admin'|'inbox';
type Sheet='card'|'demo'|'surveyDone'|'claimDone'|'editDone'|'editorLogin'|'copy'|'media'|null;
const STORAGE='revibe-preview-v1';
const roleNames:Record<Role,string>={guest:'来場者',performer:'出演者',reception:'受付担当',admin:'進行・管理者'};
const phaseNames:Record<Phase,string>={before:'開場前',live:'上演中',break:'休憩中',bingo:'ビンゴ',after:'終演後'};
const initialState=()=>{if(demo)return freshDemo();if(cloudEnabled())return seedState();try{const s=JSON.parse(localStorage.getItem(STORAGE)??'null');return s?.version===1?s as EventState:seedState()}catch{return seedState()}};
function useEventApp(){
 const [state,setState]=useState<EventState>(initialState),[role,setRole]=useState<Role>(invited?'guest':'performer'),[guest,setGuest]=useState(GUEST_ID);
 const params=new URLSearchParams(window.__REVIBE_CLOUD__?.query||location.search);
 const [auth,setAuth]=useState<ParticipantAuth|null>(()=>participantMode()?readAuth():null);
 const [page,setPage]=useState<Page>(invited?'claim':participantMode()&&!auth?'login':'live'),[selected,setSelected]=useState('team-1');
 const [token,setToken]=useState(params.get('ticket')??'demo-invite-01'),[drafts,setDrafts]=useState<Record<string,string>>({});
 const [sheet,setSheet]=useState<Sheet>(null),[toast,setToast]=useState(''),[error,setError]=useState(''),[media,setMedia]=useState(0),[copyUrl,setCopyUrl]=useState('');
 const [edit,setEdit]=useState<Team|null>(null),[targetName,setTargetName]=useState(''),[mediaFile,setMediaFile]=useState<CloudFile|null>(null),[uploads,setUploads]=useState(0);

 const [performer,setPerformer]=useState(PERFORMER_ID);
 const cloud=useCloudState(state,setState,participantMode()?(auth?.token||''):'owner');
 useEffect(()=>{if(auth){setRole(auth.role);setGuest(auth.personId)}},[auth]);
 const loggedIn=(value:ParticipantAuth)=>{writeAuth(value);setAuth(value);setGuest(value.personId);setRole(value.role);setPage(page==='claim'?'ticket':'live')};
 const logout=()=>{void cloudCall({action:'logout'}).catch(()=>{});writeAuth(null);setAuth(null);setDrafts({});setEdit(null);setMediaFile(null);setSheet(null);setPage('login');setState(seedState())};
 useEffect(()=>{const expire=()=>{writeAuth(null);setAuth(null);setDrafts({});setSheet(null);setPage('login');setError('もう一度ログインしてください。')};window.addEventListener('revibe-session-expired',expire);return()=>window.removeEventListener('revibe-session-expired',expire)},[]);
 const keyboard=useKeyboard();
 const person=state.people.find(person=>person.id===(participantMode()?auth?.personId:role==='performer'?performer:guest))??{id:'anonymous',name:'',nickname:'ゲスト',teamIds:[]},current=state.teams[state.settings.current]??{id:'',name:'準備中',title:'',intro:'',members:[],image:'/media/live-stage.webp',music:'',cue:'',lighting:'',messages:[]},team=state.teams.find(t=>t.id===selected)??current;
 useEffect(()=>{if(cloud.enabled||demo)return;const safe={...state,teams:state.teams.map(t=>({...t,image:t.image.startsWith('blob:')?'/media/live-stage.webp':t.image}))};try{localStorage.setItem(STORAGE,JSON.stringify(safe))}catch{/* Storage can be disabled in embedded browsers. */};},[state,cloud.enabled]);
 useEffect(()=>{if(!toast)return;const id=setTimeout(()=>setToast(''),2800);return()=>clearTimeout(id)},[toast]);
 const nav=(p:Page)=>{keyboard.hide();setToast('');setError('');setPage(p)};
 const notify=(s:string)=>setToast(s);
 const previous=useRef<EventState|null>(null);
 const room=useLiveRoom((reply,first)=>{
  const next=reply.state;
  if(!next)return;
  const before=previous.current;previous.current=next;
  const chosen=next.activePerformer||PERFORMER_ID;
  if(!invited)setPerformer(chosen);
  const justReceived=next.tickets.find(t=>t.performerId===chosen&&t.personId&&before&&!before.tickets.some(b=>b.id===t.id&&b.personId));
  if(invited&&reply.personId){
   setGuest(reply.personId);setRole('guest');
   if(first||page==='claim')setPage('ticket');
   if(before&&next.tickets[0]?.checkedAt&&!before.tickets[0]?.checkedAt)notify('入場を受け付けました');
  }else if(!invited){
   if(justReceived){
     setGuest(justReceived.personId!);notify(justReceived.id+' を友人が受け取りました');
     if(next.tickets.some(t=>t.personId&&t.token&&copyUrl.includes('ticket='+t.token+'#')))setSheet(current=>current==='copy'?null:current)
   }
   else if(first||chosen!==before?.activePerformer){
    const last=next.tickets.filter(t=>t.performerId===chosen&&t.personId&&!t.checkedAt).at(-1);
    if(last)setGuest(last.personId!);else setGuest(GUEST_ID)
   }
   if(before&&next.feedback.length>before.feedback.length&&next.feedback.at(-1)?.personId!==person.id&&(role==='admin'||person.teamIds.includes(next.feedback.at(-1)?.teamId||''))){
    notify((next.teams.find(t=>t.id===next.feedback.at(-1)?.teamId)?.name||'チーム')+'に感想が届きました');
   }
  }
  setState(next);
 },notify);
 useEffect(()=>{if(room.ended){keyboard.hide();setSheet(null);setDrafts({});setToast('')}},[room.ended]);
 const send=(cmd:string,fields:Record<string,unknown>={},done?:()=>void)=>room.send(cmd,{actor:person.id,...fields},done);
 const settings=(patch:Partial<EventState['settings']>,done?:()=>void)=>void send('scene',{patch},done);

 const attempt=(fn:()=>void)=>{try{fn();setError('')}catch(e){setError((e as Error).message)}};
 const blur=(e:React.FocusEvent<HTMLInputElement|HTMLTextAreaElement>)=>{if(!(e.relatedTarget instanceof HTMLInputElement)&&!(e.relatedTarget instanceof HTMLTextAreaElement))keyboard.hide()};
 const select=(t:Team)=>{setSelected(t.id);nav('team')};

 const success=(s:Sheet,name='')=>{keyboard.hide();setTargetName(name);setSheet(s)};
 const switchRole=(r:Role)=>{keyboard.hide();setToast('');setRole(r);setSheet(null);setError('');setPage(r==='admin'?'admin':r==='reception'?'reception':r==='performer'?'my':'live')};
 const editor=(t:Team)=>{keyboard.hide();setSelected(t.id);if(participantMode()){if(auth?.role!=='admin'&&!auth?.editorTeamIds.includes(t.id)){notify('チームの管理担当は準備中です');return;}setEdit({...t,members:[...t.members]});nav('editor');return;}setSheet('editorLogin')};
 const [copyLabel,setCopyLabel]=useState(''),[copyResult,setCopyResult]=useState('');
 const copy=async(t:string,n:number)=>{
  if(!room.links[n-1]){notify('接続を確認しています。もう一度お試しください');void room.refresh();return;}
  let url:string;
  try{url=inviteLink(window.__REVIBE_CLOUD__,t,location.href)}catch(e){notify((e as Error).message);return;}
  url=new URL('./',location.href).href+'?ticket='+encodeURIComponent(t)+'#join='+room.links[n-1];setCopyUrl(url);setCopyLabel('チケット'+String(n).padStart(2,'0'));setCopyResult('コピーしています…');setSheet('copy');
  try{
   await navigator.clipboard.writeText(url);
   setCopyResult('受取URLをコピーしました。QRの代わりにURLも送れます。');
  }catch{setCopyResult('自動コピーが使えません。「URLを選択」からコピーしてください。')}
 };
 return {room,send,copyLabel,copyResult,performer,setPerformer,auth,loggedIn,logout,cloud,mediaFile,setMediaFile,uploads,setUploads,state,setState,role,setRole,guest,setGuest,page,selected,setSelected,token,setToken,drafts,setDrafts,sheet,setSheet,toast,error,setError,media,setMedia,copyUrl,edit,setEdit,targetName,keyboard,person,current,team,nav,notify,settings,attempt,blur,select,success,switchRole,editor,copy};
}
const AppContext=createContext<ReturnType<typeof useEventApp>|null>(null);
const useApp=()=>useContext(AppContext)!;
function Primary({children,onClick,disabled=false}:{children:ReactNode;onClick?:()=>void;disabled?:boolean}){const keyboard=useKeyboard();return <button className="primary" onPointerDown={e=>e.preventDefault()} onClick={()=>{keyboard.hide();onClick?.()}} disabled={disabled}><span>{children}</span><Arrow size={22}/></button>}
function LinkButton({children,onClick}:{children:ReactNode;onClick:()=>void}){return <button className="text-link" onPointerDown={e=>e.preventDefault()} onClick={onClick}>{children}<Arrow size={18}/></button>}
function Title({children}:{children:ReactNode}){return <h2 className="section-title">{children}</h2>}
function Empty({children}:{children:ReactNode}){return <div className="empty">{children}</div>}
function ErrorLine(){const a=useApp();return a.error?<p className="error" role="alert">{a.error}</p>:null}
function Field({label,value,onChange,type='text',help='',placeholder='',area=false,id}:{label:string;value:string;onChange:(value:string)=>void;type?:string;help?:string;placeholder?:string;area?:boolean;id:string}){const a=useApp();return <div className="field"><label htmlFor={id}>{label}</label>{area?<KeyboardTextarea id={id} value={value} onChange={e=>onChange(e.target.value)} onBlur={a.blur} placeholder={placeholder} rows={4} maxLength={2000}/>:<KeyboardInput id={id} type={type} value={value} onChange={e=>onChange(e.target.value)} onBlur={a.blur} placeholder={placeholder}/>} {help?<p className="micro">{help}</p>:null}</div>}
function Header(){
 const a=useApp();
 if(invited&&(a.page==='claim'||a.room.ended)||participantMode()&&(!a.auth||a.page==='claim'))return <header className="event-header"><button className="logo-button" aria-label="RE:VIBE"><DriveImage src="/media/logo.webp" alt="RE:VIBE"/></button></header>;
 const operational=['editor','reception','admin'].includes(a.page);
 const simple=!['live','program','bingo'].includes(a.page);
 const back=()=>a.nav(a.page==='my'?'live':a.page==='team'?'program':['survey','album','claim','login'].includes(a.page)?'live':'my');
 const heading=a.page==='editor'?'チーム編集':a.page==='reception'?'受付':'進行管理';
 const shortcuts=!operational&&!['claim','login'].includes(a.page)&&(a.role==='guest'||a.role==='performer');
 return <header className={'event-header'+(operational?' operational-header':'')+(shortcuts?' participant-header':'')}>
   {simple?<button className="back-button" aria-label="戻る" onClick={back}><Back size={23}/>{!operational&&!shortcuts?<span>戻る</span>:null}</button>:null}
   <button className="logo-button" aria-label="RE:VIBE いまへ戻る" onClick={()=>a.nav('live')}><DriveImage src="/media/logo.webp" alt="RE:VIBE"/></button>
   {invited?<button className="sync-live" onClick={()=>void a.room.refresh()}>{a.room.problem?'再接続中':'同期中'}</button>:demo?<button className="demo-toggle" onClick={()=>a.setSheet('demo')}>デモ操作</button>:null}
   {operational?<h1 className="header-title">{heading}</h1>:shortcuts?<div className="quick-access">
     <button className="card-shortcut" aria-label="ビンゴカード" aria-haspopup="dialog" aria-expanded={a.sheet==='card'}
       onClick={()=>{a.keyboard.hide();a.notify('');a.setSheet('card')}}><Grid size={25} weight="bold"/><span>ビンゴ</span></button>
     {a.page!=='ticket'?<button className="qr-shortcut" onClick={()=>a.nav('ticket')}><Qr size={25}/><span>チケットQR</span></button>:null}
   </div>:null}
 </header>
}
function Footer(){const a=useApp();const active=['team','program'].includes(a.page)?'program':['my','ticket','editor','inbox'].includes(a.page)?'my':'live';return <nav className="event-nav" aria-label="メインナビゲーション">{([{id:'live',text:'いま',Icon:Play},{id:'program',text:'プログラム',Icon:Calendar},{id:'my',text:'マイページ',Icon:User}] as const).map(({id,text,Icon})=><button key={id} className={active===id?'active':''} aria-current={active===id?'page':undefined} onClick={()=>a.nav(id)}><Icon size={27} weight={active===id?'bold':'regular'}/><span>{text}</span></button>)}</nav>}
function ApplauseButton({team,compact=false}:{team:Team;compact?:boolean}){
 const a=useApp(),applauded=!!a.state.applause[team.id]?.includes(a.person.id);
 const pending=a.room.busy==='clap';
 const count=a.state.applauseTotals?.[team.id]??a.state.applause[team.id]?.length??0;
 const label=pending?'送信中…':applauded?'拍手済み':'拍手を送る';
 return <button className={'clap '+(applauded&&!pending?'clapped':'')} aria-label={compact?team.name+'に'+label:label} aria-pressed={applauded&&!pending} disabled={pending} onClick={()=>{
  if(applauded){a.notify('拍手はチームに届いています');return}
  void a.send('clap',{team:team.id},()=>a.notify('拍手を送りました！'))
 }}><span><Clap size={29}/></span>{!compact?label+(count?' '+count:''):null}</button>
}
function InlineFeedback({team}:{team:Team}){
 const a=useApp();
 const [pinned,setPinned]=useState<string|null>(null);
 const [receipt,setReceipt]=useState('');
 const prefix=a.person.id+':';
 const targetId=chooseRecipient(team.id,pinned,pinned?a.drafts[prefix+pinned]??'':'');
 const target=a.state.teams.find(item=>item.id===targetId);
 const key=prefix+targetId;
 const value=a.drafts[key]??'';
 const sending=a.room.busy==='feedback';
 const enabled=!!target&&a.room.ready&&!a.room.busy&&a.state.settings.feedbackOpen&&!!value.trim();
 if(!a.state.settings.feedbackOpen)return <p className="instant-closed">チームへの感想受付は終了しました</p>;
 function submit(){
   if(!enabled||!target)return;
   a.keyboard.hide();
   const sent=value;
   void a.send('feedback',{team:target.id,text:sent.trim()},()=>{
     a.setDrafts(d=>d[key]===sent?{...d,[key]:''}:d);
     setPinned(null);
     setReceipt(target.name+' に送りました');
     a.notify(target.name+' に感想を送りました');
   });
 }
 return <div className="instant" data-sending={sending}>
   <div className="instant-label">
     <label htmlFor="instant-message">{target?.name??'送信先を確認中'} への感想</label>
     {targetId!==team.id?<button type="button" onClick={()=>{setPinned(null);setReceipt('')}}>いまの演目に戻る</button>:null}
   </div>
   <div className="instant-entry">
     <KeyboardTextarea id="instant-message" rows={1} maxLength={2000} value={value} readOnly={sending}
       placeholder="感想をひとこと…" onBlur={a.blur}
       onChange={e=>{
         const text=e.currentTarget.value;
         setReceipt('');setPinned(text.trim()?targetId:null);
         a.setDrafts(d=>({...d,[key]:text}));
       }}
       onKeyDown={e=>{
         if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)&&!e.nativeEvent.isComposing&&!e.repeat){e.preventDefault();submit()}
       }}/>
     <button type="button" disabled={!enabled} onPointerDown={e=>e.preventDefault()} onClick={submit}>
       {sending?'送信中…':'送信'}{!sending&&<Arrow weight="bold" size={17}/>}
     </button>
   </div>
   <p className="instant-info" role="status">{sending?'送信中…':receipt||
     (targetId!==team.id?'演目が変わりました。送信先は入力時のチームです。':'ニックネームでチームだけに届きます')}</p>
 </div>
}
function ProjectionLink(){
 if(invited||!demo)return null;
 return <a className="projection-link" href="./?screen=bingo" target="_blank" rel="noopener noreferrer">
   <Grid size={21}/><span>ビンゴの投影画面を開く</span><Arrow size={19}/>
 </a>
}
function Live(){const a=useApp(),t=a.current,next=a.state.teams[a.state.settings.current+1];return <><section className="live-hero"><DriveImage src={t.image} className="hero-photo" alt={t.name+'のステージイメージ'}/><div className="hero-heading"><p className="live-status"><i/>上演中</p><h1 className={t.name.length>11?'long-title':''}>{t.name}</h1><p>{t.title}</p><button className="stage-members" onClick={()=>a.select(t)}>メンバーを見る</button></div><div className="live-messages"><h2>チームからのコメント</h2><p>{teamLine(t.name)}</p></div></section><div className="live-actions"><InlineFeedback key={a.person.id} team={t}/><div className="live-support"><ApplauseButton team={t}/><LinkButton onClick={()=>next?a.select(next):a.nav('program')}>{next?'次の演目を見る':'プログラムを見る'}</LinkButton></div></div></>}
function Thanks(){const a=useApp();return <><div className="thanks-photo"><DriveImage src="/media/finale.webp" alt="フィナーレのイメージ"/></div><section className="thanks-copy"><h1>THANK YOU!</h1><p className="thanks-lead">ご参加ありがとうございました</p><p className="after-state">{a.state.settings.feedbackOpen?(a.state.settings.surveyOpen?'感想・アンケート受付中':'チームへの感想受付中'):'チームへの感想受付は終了しました'}</p><Primary disabled={!a.state.settings.surveyOpen} onClick={()=>a.nav('survey')}><span>{a.state.settings.surveyOpen?'イベントアンケートに答える':'アンケート受付は終了しました'}<small>約1分</small></span></Primary>{a.state.settings.feedbackOpen?<LinkButton onClick={()=>a.nav('program')}>チームに感想を届ける</LinkButton>:null}{a.state.settings.albumVisible?<section className="album-preview"><Title>当日の写真・動画</Title>{a.cloud.enabled?<CloudAlbum compact/>:<div className="album-thumbs">{['/media/live-stage.webp','/media/finale.webp'].map((src,i)=><button key={src} onClick={()=>{a.setMedia(i);a.nav('album')}}><DriveImage src={src} alt={i===0?'ステージ写真':'フィナーレ写真'}/></button>)}</div>}<LinkButton onClick={()=>a.nav('album')}>アルバムを見る</LinkButton></section>:null}</section></>}
function Home(){const a=useApp();if(a.state.settings.phase==='bingo')return <Bingo/>;if(a.state.settings.phase==='after')return <Thanks/>;if(a.state.settings.phase==='break')return <section className="pad"><h1 className="page-title">ただいま休憩中</h1><DriveImage className="break-photo" src="/media/finale.webp" alt="イベントイメージ"/><Title>次のステージ</Title><h2 className="profile-name">{a.current.name}</h2><Primary onClick={()=>a.nav('program')}>チームに感想を届ける</Primary></section>;if(a.state.settings.phase==='before')return <section className="pad"><DriveImage className="break-photo" src="/media/live-stage.webp" alt="ステージイメージ"/><h1 className="profile-name">RE:VIBE</h1><p>2027.01.30 SAT</p><Title>同じステージから、もう一度。</Title><Primary onClick={()=>a.nav('ticket')}>電子チケットを表示</Primary></section>;return <Live/>}
function Program(){const a=useApp(),live=a.state.settings.phase==='live';return <section className="pad"><h1 className="page-title">プログラム</h1><p className="intro">{a.state.teams.length?`${a.state.teams.length}チームのステージ　／　順番は仮です`:'チーム情報は準備中です。'}</p>{live?<><p className="small-live"><i/>上演中</p><button className="program-feature" onClick={()=>a.select(a.current)}><DriveImage src={a.current.image} alt={a.current.name}/><div><strong>{a.current.name}</strong><p>{a.current.title}</p></div></button></>:<p className="program-state">{a.state.settings.phase==='after'?'全演目の上演が終了しました':phaseNames[a.state.settings.phase]}</p>}<div className="program-list">{a.state.teams.map((t,i)=><button key={t.id} className={live&&i===a.state.settings.current?'selected':''} onClick={()=>a.select(t)}><DriveImage src={t.image} alt=""/><span>{String(i+1).padStart(2,'0')}</span><strong>{t.name}</strong>{live&&i===a.state.settings.current?<b className="live-pill">上演中</b>:live&&i===a.state.settings.current+1?<b className="next-pill">NEXT</b>:null}<Arrow size={17}/></button>)}</div></section>}
function TeamDetail(){const a=useApp(),t=a.team;return <><div className="pad team-heading"><h1 className="page-title">{t.name}</h1></div><DriveImage className="team-cover" src={t.image} alt={t.name}/><div className="pad"><h2 className="work-title">{t.title}</h2>{t.intro?<p className="team-intro">{t.intro}</p>:null}<h3 className="members-label">MEMBERS</h3><ul className="cast-names">{t.members.map((label,n)=><li key={n}>{label}</li>)}</ul><Title>チームからのコメント</Title><div className="team-cheer-row"><p className="team-cheer">{teamLine(t.name)}</p><ApplauseButton team={t} compact/></div><InlineFeedback key={t.id+a.person.id} team={t}/></div></>}
function TicketQr({value,label='受付用チケットQRコード'}:{value:string;label?:string}){const [url,setUrl]=useState('');useEffect(()=>{let active=true;QRCode.toDataURL(value,{width:500,margin:4,color:{dark:'#080a0f',light:'#ffffff'}}).then(v=>{if(active)setUrl(v)});return()=>{active=false}},[value]);return <div className="ticket-qr">{url?<DriveImage src={url} alt={label}/>:<Qr size={100}/>}</div>}
function TicketPage(){const a=useApp(),ticket=a.state.tickets.find(t=>t.personId===a.person.id);if(a.cloud.enabled&&!ticket)return <section className="pad"><h1 className="page-title">電子チケット</h1><Empty>チケットはまだ発行されていません。</Empty></section>;return <section className="pad ticket-page"><h1 className="page-title">{a.role==='performer'?'出演者パス':'電子チケット'}</h1><p className="event-date">RE:VIBE / 2027.01.30 SAT</p><TicketQr value={participantMode()?(ticket?.token||''):'revibe-demo:'+(ticket?.id??'P-001')}/><p className="qr-instruction">受付でこのQRを見せてください</p><span className={'ticket-state '+(ticket?.checkedAt?'checked':'')}>{ticket?.checkedAt?'入場済み':'未入場'}</span><h2 className="ticket-id">{ticket?.id??'P-001'}</h2><p className="ticket-nickname">{a.person.nickname}</p>{a.person.name!==a.person.nickname?<p className="ticket-name">{a.person.name}</p>:null}<p className="ticket-type">{a.role==='performer'?'出演者本人用パス':'出演者配布チケット'}</p>{invited&&a.state.settings.phase==='live'&&a.state.settings.feedbackOpen?<InlineFeedback key={a.person.id} team={a.current}/>:null}<button className="secondary" onClick={()=>a.nav('program')}><Calendar size={23}/>プログラムを見る<Arrow size={18}/></button></section>}
function Invitations(){
 const a=useApp(),tickets=ticketsFor(a.state,a.person.id),available=tickets.filter(t=>!t.personId&&t.token);
 return <><div className="section-heading"><Title>友人に送るチケット</Title><span>未受取 {available.length} / {tickets.length}枚</span></div>
 <p className="invite-help">{!tickets.length?'配布用チケットは発行準備中です。':!available.length?'すべて受取済みです。受取済みのURLは再配布できません。':'「QR・URL」を開いて、友人のスマホで読み取ります。1人につき1枚です。'}</p>
 <div className="ticket-list">{tickets.map((t,i)=><div className="ticket-row" key={t.id}><strong>チケット{String(i+1).padStart(2,'0')}</strong><span className={'status-badge '+(t.personId?'cyan':'')}>{t.personId?ticketStatus(t):'未受取'}</span>{!t.personId&&t.token?<button className="copy-button" disabled={!a.room.links[i]} aria-label={'チケット'+(i+1)+'のURLをコピー'} onClick={()=>a.copy(t.token,i+1)}><Copy size={15}/>{a.room.links[i]?"QR・URL":"接続中…"}</button>:null}</div>)}</div>
 {demo&&available.length?<button className="secondary sample-invite" onClick={()=>{a.setToken(available[0].token);a.nav('claim')}}>この端末だけで受取を体験<Arrow size={18}/></button>:null}
 {a.cloud.enabled?<button className="ticket-refresh" disabled={!a.cloud.settled} onClick={()=>a.cloud.reload()}>受取状況を更新</button>:null}</>
}
function inboxFor(a:ReturnType<typeof useEventApp>){
 return a.state.feedback.filter(f=>a.role==='admin'||a.role==='performer'&&a.person.teamIds.includes(f.teamId));
}
function CastPicker(){
 const a=useApp(),[index,setIndex]=useState(a.state.settings.current);
 const team=a.state.teams[index];
 if(invited||!team||!lineup[index])return <Empty>対象のチームを選択してください。</Empty>;
 return <section className="pad cast-page"><h1 className="page-title">出演者・チームを選ぶ</h1>
 <p className="cast-guide">チームを選び、出演者をタップしてください。その演目が上演中になり、本人のマイページが開きます。</p>
 <label htmlFor="cast-team">チーム</label>
 <select id="cast-team" value={index} onChange={e=>setIndex(Number(e.target.value))}>{a.state.teams.map((t,i)=><option key={t.id} value={i}>{t.name}</option>)}</select>
 <h2>出演メンバー <span>{lineup[index].dancers.length}名</span></h2>
 <div className="cast-rows">{lineup[index].dancers.map(([id,nick])=>{
   const key='cast-'+id,p=a.state.people.find(p=>p.id===key);
   const current=key===a.performer&&index===a.state.settings.current;
   return <button key={key} aria-pressed={current} disabled={!!a.room.busy||!a.room.ready} onClick={()=>void a.send('cast',{member:key,team:team.id},()=>{a.setSelected(team.id);a.switchRole('performer');a.notify(nick+' のマイページです')})}>
    <span>{nick}</span>{p&&p.teamIds.length>1?<small>{p.teamIds.length}演目</small>:null}{current?<Check size={21}/>:null}
   </button>
 })}</div><p className="cast-guide">複数の演目に出演する場合も、友人用チケットは1人合計3枚です。</p></section>
}
function MyPage(){const a=useApp(),p=a.person,inbox=inboxFor(a);return <section className="pad my-page"><h1 className="page-title">マイページ</h1><span className="badge">{roleNames[a.role]}</span><h2 className="profile-name">{p.nickname}</h2>{a.role==='performer'&&!invited?<button className="cast-change" onClick={()=>a.nav('cast')}>出演者・チームを選ぶ</button>:null}<button className="secondary" onClick={()=>a.nav('ticket')}><Qr size={25}/>{a.role==='performer'?'出演者パス':'電子チケット'}<Arrow size={18}/></button><LinkButton onClick={()=>a.nav('bingo')}>ビンゴカードを見る</LinkButton>{a.role==='performer'?<><button className="sync-inbox" onClick={()=>{a.setSelected(inbox.at(-1)?.teamId||a.current.id);a.nav('inbox')}}><span>チームに届いた感想</span><strong>{inbox.length}件</strong></button><Invitations/><Title>所属チーム</Title><div className="team-links">{p.teamIds.map(id=>{const t=a.state.teams.find(t=>t.id===id)!;return <div key={id}><button onClick={()=>a.select(t)}>{t.name}<Arrow size={15}/></button><button className="edit-link" aria-label={t.name+'のチーム編集'} onClick={()=>a.editor(t)}><Pencil size={16}/>チーム編集</button></div>})}</div></>:<><Title>自分が届けた感想</Title>{a.state.feedback.filter(f=>f.personId===p.id).length?a.state.feedback.filter(f=>f.personId===p.id).map(f=><article className="feedback-item" key={f.id}><strong>{a.state.teams.find(t=>t.id===f.teamId)?.name}</strong><p>{f.text}</p></article>):<Empty>まだ感想を送っていません。<br/>気になった作品に、ひとこと届けてみませんか。</Empty>}<LinkButton onClick={()=>a.nav('program')}>作品を探す</LinkButton></>}{a.role==='admin'?<Primary onClick={()=>a.nav('admin')}>進行管理へ</Primary>:null}{a.role==='reception'?<Primary onClick={()=>a.nav('reception')}>受付へ</Primary>:null}{participantMode()?<LinkButton onClick={a.logout}>ログアウト</LinkButton>:null}</section>}
function ClaimForm({login=false}:{login?:boolean}){const a=useApp();const [name,setName]=useState(''),[nick,setNick]=useState(''),[pass,setPass]=useState(''),[show,setShow]=useState(false),[busy,setBusy]=useState(false);const submit=async()=>{a.setError('');setBusy(true);try{if(!name.trim())throw new Error('氏名を入力してください。');if(pass.length<4)throw new Error('パスキーは4文字以上で入力してください。');if(participantMode()){const reply=await cloudCall({action:login?'login':'claim',name,passkey:pass,nickname:nick,ticketToken:a.token});a.loggedIn(reply.auth);a.notify(login?'ログインしました':'チケットを受け取りました');}else if(login){const matches=[];for(const saved of Object.values(a.state.credentials)){const person=a.state.people.find(p=>p.id===saved.personId);if(person?.name.normalize('NFKC').replace(/\s/g,'')!==name.normalize('NFKC').replace(/\s/g,''))continue;const c=await passwordHash(pass,saved.salt);if(c.hash===saved.hash)matches.push(saved);}if(matches.length!==1)throw new Error('氏名とパスキーを確認してください。');a.setGuest(matches[0].personId);a.setRole('guest');a.nav('ticket');a.notify('ログインしました')}else{const c=await passwordHash(pass);const p:Person={id:crypto.randomUUID(),name:name.trim(),nickname:nick.trim(),teamIds:[]};a.setState(claimTicket(a.state,a.token,p,c));a.setGuest(p.id);a.setRole('guest');a.nav('ticket');a.success('claimDone')}setPass('')}catch(e){a.setError((e as Error).message)}finally{setBusy(false)}};if(participantMode()&&a.auth&&!login){
 const owned=a.state.tickets.some(t=>t.token===a.token&&t.personId===a.auth?.personId);
 return <section className="pad form-page"><h1 className="page-title">{owned?'受取済みのチケットです':'ログイン中です'}</h1>
 <p className="invite-help">{owned?'マイページからいつでも表示できます。':'別の方が受け取る場合は、ログアウトしてから登録してください。'}</p>
 <Primary onClick={()=>a.nav(owned?'ticket':'my')}>{owned?'電子チケットを表示':'マイページに戻る'}</Primary>
 {!owned?<LinkButton onClick={()=>{a.logout();a.nav('claim')}}>ログアウトして受け取る</LinkButton>:null}</section>
 }
 if(demo&&!login){
 if(invited&&!a.room.offer)return <section className="pad"><h1 className="page-title">チケットを確認中…</h1></section>;
 const t=invited?a.room.offer:a.state.tickets.find(t=>t.token===a.token&&t.performerId===a.performer);
 return <section className="pad form-page claim-page"><p className="event-date">2027.01.30 SAT</p><h1 className="page-title">チケットを受け取る</h1>
 {t&&!t.personId?<><p className="claim-welcome">{invited?a.room.sender:a.person.nickname}さんからのチケットです。</p><p className="invite-help">受け取ると出演者のスマホにも反映されます。感想は仮のニックネームで届きます。</p><ErrorLine/>
 <Primary disabled={!a.room.ready||!!a.room.busy} onClick={()=>void a.send('claim',{slot:Number(t.token.slice(-1))},()=>{a.setGuest('sample-'+t.id);a.setRole('guest');a.nav('ticket');a.success('claimDone')})}>{!a.room.ready?'接続中…':a.room.busy?'受取中…':'デモ来場者で受け取る'}</Primary></>:<Empty>{t?'受取済みのチケットです。':'このデモ券は見つかりません。'}</Empty>}
 {!invited?<LinkButton onClick={()=>a.switchRole('performer')}>出演者のマイページへ</LinkButton>:null}</section>
 }
 return <section className="pad form-page claim-page"><p className="event-date">2027.01.30 SAT</p><h1 className="page-title">{login?'RE:VIBEにログイン':'チケットを受け取る'}</h1><p className="claim-welcome">{login?'氏名とパスキーで、当日を楽しもう。':'当日を楽しむ準備をしよう。'}</p><Field id="guest-name" label="氏名" value={name} onChange={setName} help={login?'登録時のフルネームを入力してください。':'受付で使用します。公開されません。'} placeholder="氏名を入力"/>{!login?<Field id="guest-nickname" label="ニックネーム" value={nick} onChange={setNick} help="チームに届く感想に表示されます。" placeholder="投稿名を入力"/>:null}<div className="password-wrap"><Field id="guest-pass" label="パスキー" value={pass} onChange={setPass} type={show?'text':'password'}/><button className="show-pass" aria-label="パスキーの表示を切り替え" onClick={()=>setShow(s=>!s)}><Eye size={22}/></button></div><ErrorLine/><Primary disabled={busy||pass.length<4||!name.trim()||!login&&!nick.trim()} onClick={submit}>{busy?'確認しています…':login?'ログイン':'チケットを受け取る'}</Primary><p className="micro center">{login?'パスキーを忘れた場合は運営にお声がけください。':'登録後は、あなた専用のチケットになります。'}</p>{login&&participantMode()?<p className="micro center">初めての方は、出演者から受け取った<br/>チケットURLを開いてください。</p>:<LinkButton onClick={()=>a.nav(login?'claim':'login')}>{login?'初めて受け取る方はこちら':'登録済みの方はこちら'}</LinkButton>}</section>}

const transientNotes=new Map<string,Notes>();
function cardNotes(key:string){
 try{
   const item=localStorage.getItem(key);
   if(item)return JSON.parse(item) as Notes;
 }catch{/* Memory fallback for browsers with storage disabled. */}
 return transientNotes.get(key);
}
function Bingo({compact=false}:{compact?:boolean}){
 const a=useApp(),card=a.state.cards[a.person.id];
 const noteKey='revibe:dabs:'+(practice?'practice':'event')+':'+a.person.id;
 const [,refreshNotes]=useState(0);
 useEffect(()=>{
   const changed=(event:StorageEvent)=>{if(event.key===noteKey)refreshNotes(v=>v+1)};
   window.addEventListener('storage',changed);
   return ()=>window.removeEventListener('storage',changed);
 },[noteKey]);
 const claimed=a.state.claims.find(c=>c.personId===a.person.id);
 const active=a.state.settings.phase==='bingo',ended=a.state.settings.phase==='after';
 const drawn=active||ended?a.state.drawn:[];
 const server=a.state.marks[a.person.id]??[0];
 const marks=card?readMarks(card,drawn,server,cardNotes(noteKey)):[0];
 const ready=(!demo||a.room.ready)&&a.cloud.loaded;
 const close=()=>{a.notify('');a.setSheet(null)};
 const left=card&&active?countMissing(card,new Set(drawn)):null;
 const hint=ended?'ビンゴは終了しました':!active?'抽選が始まると、ここに番号が表示されます':
   claimed?'':left===0?'ビンゴ！ 下のボタンで申告できます':left===1?'リーチ！ あと1マスでビンゴです':'出た数字をタップしてマーク';
 const label=claimed?(claimed.status==='confirmed'?'当選確定！ステージへどうぞ':'申告済み・確認をお待ちください'):a.room.busy==='bingo'?'申告中…':'ビンゴを申告';
 return <section className={compact?'bingo-page card-popup':'pad bingo-page'}>
   {compact?<button className="card-close" onClick={close}>閉じる</button>:<h1 className="page-title">BINGO</h1>}
   {!ready||!card?<Empty>{!ready?'カードを読み込んでいます…':'ビンゴカードが見つかりません。チケットをご確認ください。'}</Empty>:<>
     {active?<div className="current-number" aria-live="polite"><span>いまの番号</span><strong>{drawn.at(-1)??'–'}</strong></div>:null}
     <div className="bingo-card" aria-label="あなたのビンゴカード">
       <div className="bingo-letters">{'BINGO'.split('').map(x=><span key={x}>{x}</span>)}</div>
       {card.map((row,r)=><div className="bingo-row" key={r}>{row.map((n,c)=>{
         const marked=!n||((active||ended)&&marks.includes(n));
         return <button key={c} aria-label={n===0?'FREE':String(n)} aria-pressed={marked} disabled={!active||!n}
           className={(marked?'marked':drawn.includes(n)?'available':'')+(n===drawn.at(-1)?' latest-ball':'')}
           onClick={()=>{
             if(!drawn.includes(n)){a.notify('まだ出ていない数字です');return}
             const saved=toggleMark(card,drawn,marks,n);
             transientNotes.set(noteKey,saved);
             try{localStorage.setItem(noteKey,JSON.stringify(saved))}catch{/* Keep in this tab. */}
             refreshNotes(v=>v+1);a.notify('');
           }}>{n===0?'FREE':n}</button>
       })}</div>)}
     </div>
     {(!claimed||compact&&a.room.problem)?<p className="micro center card-hint" role="status">{compact&&(a.room.problem||a.toast)||hint}</p>:null}
     {!compact?<ErrorLine/>:null}
     {claimed?<div className="claim-state" data-result={claimed.status} role="status"><Done size={22} weight="fill"/>{label}</div>
       :active?<Primary disabled={!!a.room.busy||!isBingo(card,drawn)} onClick={()=>void a.send('bingo')}>{label}</Primary>:null}
     {drawn.length?<div className="drawn-history"><strong>出た番号</strong><p>{drawn.join(' · ')}</p></div>:null}
     {active?<p className="bingo-note">上位4名がステージへ。景品はくじ引きで決定！</p>:null}
   </>}
 </section>
}
function PracticeScreen(){
 const a=useApp(),active=a.state.settings.phase==='bingo';
 const drawing=!!a.room.busy;
 const full=a.state.drawn.length>=75;
 const waiting=invited&&a.page==='claim';
 const current=a.state.claims.filter(c=>c.status==='pending');
 const finished=a.state.claims.filter(c=>c.status==='confirmed').length;
 const [reset,setReset]=useState(false);
 const start=()=>a.settings({phase:'bingo',current:0});
 const again=()=>void a.send('reset',{},()=>{setReset(false);a.notify('0球に戻しました。参加用QRが新しくなりました')});
 return <>
   <header className="event-header play-top">
     <DriveImage src="/media/logo.webp" alt="RE:VIBE"/>
     <span>{invited?(waiting?'参加受付':a.person.nickname):'練習モード'}</span>
     <button className="sync-live" onClick={()=>void a.room.refresh()}>{a.room.problem?'再接続中':!a.room.ready?'接続中…':active?'抽選中':'開始前'}</button>
   </header>
   <MobileScroll className="event-scroll no-footer">
     <main className="event-main practice-main">
       {a.room.ended?<section className="pad"><h1 className="page-title">このQRは使えません</h1><p>投影画面で新しい参加QRを読み取ってください。</p></section>:
        !a.room.ready?<Empty>ビンゴに接続しています…</Empty>:
        waiting?<section className="pad practice-entry">
           <h1 className="page-title">ビンゴに参加</h1>
           <p>自分のカードを受け取ると、会場のスクリーンと同じ番号がここに届きます。</p>
           <Primary disabled={drawing||!a.room.offer||!!a.room.offer.personId} onClick={()=>void a.send('claim',{slot:a.room.slot},()=>a.nav('bingo'))}>{drawing?'カードを発行中…':'カードを受け取る'}</Primary>
        </section>:<>
         {!invited?<div className="practice-draw">
           <Primary disabled={drawing||full} onClick={()=>active?void a.send('draw'):start()}>{drawing?'通信中…':!active?'ビンゴを開始':full?'全75球の抽選終了':'次の番号を抽選'}</Primary>
         </div>:null}
         <Bingo/>
         {!invited?<div className="pad practice-options">
           {current.map(c=><div className="winner-row" key={c.personId}><strong>{c.nickname}</strong><button disabled={drawing||finished>=4} onClick={()=>void a.send('confirm',{winner:c.personId})}>当選を確定</button></div>)}
           <a href="./?screen=bingo&play=bingo" className="projection-link" target="_blank" rel="noopener noreferrer">投影画面・参加QRを開く <Arrow size={16}/></a>
           {reset?<><p>練習用カードと参加QRを無効にします。イベントのチケットと感想は残ります。</p>
             <button className="secondary" disabled={drawing} onClick={again}>練習をリセットする</button>
             <button className="text-link" onClick={()=>setReset(false)}>キャンセル</button></>:
             <button className="text-link" onClick={()=>setReset(true)}>0球からやり直す</button>}
           <a href="./">イベントに戻る</a>
         </div>:null}
        </>}
     </main>
   </MobileScroll>
   {a.toast||a.room.problem?<div className="event-toast" style={{bottom:24}} role="status">{a.room.problem||a.toast}</div>:null}
 </>
}
function SurveyForm(){const a=useApp(),old=a.state.surveys.find(s=>s.personId===a.person.id);const [rating,setRating]=useState(old?.rating??0),[good,setGood]=useState<string[]>(old?.good??[]),[suggestion,setSuggestion]=useState(old?.suggestion??'');const labels=['とても不満','不満','ふつう','満足','とても満足'],icons=[Sad,Sad,Meh,Smile,Wink];return <section className="pad form-page survey-page"><h1 className="page-title">イベントアンケート</h1><p className="intro">次のステージにつながる、あなたの声を。<span className="badge">約1分</span></p><fieldset><legend>1. イベント全体はいかがでしたか？</legend><div className="rating-options">{labels.map((label,i)=>{const Icon=icons[i];return <button key={label} aria-pressed={rating===i+1} className={rating===i+1?'selected':''} onClick={()=>setRating(i+1)}><Icon size={34} weight={rating===i+1?'fill':'regular'}/><span>{label}</span></button>})}</div></fieldset><fieldset><legend>2. よかったものは？ <small>（複数選択可）</small></legend><div className="good-options">{['演目','会場','進行','ビンゴ','雰囲気'].map(x=><label key={x}><input type="checkbox" checked={good.includes(x)} onChange={()=>setGood(g=>g.includes(x)?g.filter(v=>v!==x):[...g,x])}/><span className="checkbox-box">{good.includes(x)?<Check size={18}/>:null}</span>{x}</label>)}</div></fieldset><fieldset><legend>3. 次回へのご意見・ご要望 <small>（任意）</small></legend><KeyboardTextarea aria-label="次回へのご意見・ご要望" value={suggestion} onChange={e=>setSuggestion(e.target.value)} onBlur={a.blur} rows={4} maxLength={2000} placeholder="自由にご記入ください"/></fieldset><ErrorLine/><Primary disabled={!rating||!a.state.settings.surveyOpen} onClick={()=>a.attempt(()=>{a.keyboard.hide();void a.send('survey',{rating,good,suggestion},()=>a.success('surveyDone'))})}>{a.state.settings.surveyOpen?'回答を送る':'アンケート受付は終了しました'}</Primary><p className="micro center">回答は運営だけが確認します</p></section>}
function TeamEditor(){const a=useApp(),d=a.edit;if(!d)return <Empty>チームを選んでください。</Empty>;const change=(s:Partial<Team>)=>a.setEdit(v=>v?{...v,...s}:v);return <section className="pad form-page editor-page"><p className="editing-team">{d.name}</p><div className="edit-photo"><DriveImage src={d.image} alt="チーム写真"/><GoogleFileField kind="photo" teamId={d.id} accept="image/*" onLocal={file=>change({image:URL.createObjectURL(file)})} onSaved={file=>{change({image:file.image});a.notify('写真を保存しました')}} onError={a.setError} onBusy={busy=>a.setUploads(value=>value+(busy?1:-1))}><Photo size={24}/>写真を変更</GoogleFileField></div><Field id="team-name" label="チーム名" value={d.name} onChange={name=>change({name})}/><Field id="team-intro" label="紹介文" value={d.intro} onChange={intro=>change({intro})} area/><Field id="team-members" label="メンバーの公開名" value={d.members.join(' / ')} onChange={v=>change({members:v.split('/').map(x=>x.trim())})}/><Title>演目・音源</Title><Field id="work-title" label="演目タイトル" value={d.title} onChange={title=>change({title})}/><GoogleFileField kind="music" teamId={d.id} accept="audio/*,.mp3,.wav,.m4a,.aif,.aiff,.flac,.ogg" className="music-upload" onLocal={file=>change({music:file.name})} onSaved={file=>{change({music:file.name});a.notify('音源を保存しました')}} onError={a.setError} onBusy={busy=>a.setUploads(value=>value+(busy?1:-1))}><Music size={24}/><span>{d.music||'音源を選んでください'}</span><b>差し替える</b></GoogleFileField><Field id="music-cue" label="音出し" value={d.cue} onChange={cue=>change({cue})}/><Field id="lighting" label="照明の希望" value={d.lighting} onChange={lighting=>change({lighting})} area/><ErrorLine/><Primary disabled={a.uploads>0||!d.name.trim()||!d.title.trim()} onClick={()=>{const {image,messages,...patch}=d;void a.send('team',{team:d.id,patch},()=>a.success('editDone'))}}>変更を保存</Primary></section>}
function Reception(){
 const a=useApp();
 const initialTicket=a.state.tickets.find(t=>t.personId===a.guest)?.id??'';
 const [query,setQuery]=useState(initialTicket),[found,setFound]=useState(initialTicket),[scanning,setScanning]=useState(false);
 const video=useRef<HTMLVideoElement>(null),controls=useRef<{stop:()=>void}|null>(null),scanGeneration=useRef(0);
 useEffect(()=>()=>{scanGeneration.current++;controls.current?.stop()},[]);
 const ticket=a.state.tickets.find(ticket=>ticket.id===found),person=ticket?.personId?a.state.people.find(person=>person.id===ticket.personId):null;
 const stopScan=()=>{scanGeneration.current++;controls.current?.stop();controls.current=null;setScanning(false)};
 const search=()=>{a.keyboard.hide();setFound('');a.attempt(()=>setFound(findTicket(a.state,query).id))};
 const scan=async()=>{
  a.keyboard.hide();a.setError('');setFound('');setScanning(true);
  const generation=++scanGeneration.current;
  try{
   const {BrowserQRCodeReader}=await import('@zxing/browser');
   await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
   if(generation!==scanGeneration.current)return;
   if(!video.current)throw new Error();
   const nextControls=await new BrowserQRCodeReader().decodeFromVideoDevice(undefined,video.current,result=>{
    if(!result||generation!==scanGeneration.current)return;
    try{const match=findTicket(a.state,result.getText());setFound(match.id);setQuery(match.id);stopScan();a.setError('');a.notify('QRコードを読み取りました')}
    catch(error){setFound('');a.setError((error as Error).message)}
   });
   if(generation!==scanGeneration.current)nextControls.stop();else controls.current=nextControls;
  }catch{if(generation===scanGeneration.current){stopScan();a.setError('カメラを利用できません。チケット番号か名前で検索できます。')}}
 };
 return <section className="pad reception-page">{scanning?<div className="scanner"><video ref={video} autoPlay muted playsInline/><button onClick={stopScan}>カメラを閉じる</button></div>:null}{ticket&&person?<><div className={'reception-result '+(ticket.checkedAt?'already':'')}><Done size={84}/><h2>{ticket.checkedAt?'入場済みのチケットです':'有効なチケットです'}</h2></div><dl className="receipt"><div><dt>チケットNo.</dt><dd>{ticket.id}</dd></div><div><dt>お名前（本名）</dt><dd>{person.name}</dd></div><div><dt>ニックネーム</dt><dd>{person.nickname}</dd></div><div><dt>チケット種別</dt><dd>{ticket.id.startsWith('P-')?'出演者本人':'出演者配布'}</dd></div><div><dt>ステータス</dt><dd><span className="status-badge">{ticket.checkedAt?'入場済み':'未入場'}</span></dd></div></dl><Primary disabled={!!ticket.checkedAt} onClick={()=>a.attempt(()=>{void a.send('check',{ticket:ticket.id},()=>a.notify('入場を受け付けました'))})}>{ticket.checkedAt?'受付済み':'入場済みにする'}</Primary></>:<Empty>チケットを検索してください。</Empty>}<ErrorLine/><button className="secondary camera-button" onClick={scan}><Camera size={24}/>次のQRを読み取る<Arrow size={18}/></button><form className="search-row" onSubmit={event=>{event.preventDefault();search()}}><KeyboardInput aria-label="チケット番号または名前" value={query} onChange={event=>{setQuery(event.target.value);setFound('');a.setError('')}} onBlur={a.blur} placeholder="チケット番号・名前"/><button type="submit" className="small-primary" onPointerDown={event=>event.preventDefault()}>検索</button></form><p className="micro center">入場済みのチケットは再受付前に確認</p></section>
}
function Admin(){const a=useApp();const rows=[{key:'feedbackOpen' as const,label:'チームへの感想',Icon:Chat},{key:'surveyOpen' as const,label:'イベントアンケート',Icon:Clipboard},{key:'albumVisible' as const,label:'写真・動画',Icon:Photo}];return <section className="pad management-page"><p className="phase-label">{phaseNames[a.state.settings.phase]}</p><ProjectionLink/><Title>いまの演目</Title><h2 className="admin-current">{a.current.name}</h2><p className="admin-next">次　{a.state.teams[a.state.settings.current+1]?.name??'全演目終了'}</p><Primary disabled={a.state.settings.current>=a.state.teams.length-1} onClick={()=>{a.settings({current:a.state.settings.current+1,phase:'live'},()=>a.notify('上演中の演目を切り替えました'))}}>次の演目へ</Primary><button className="secondary" onClick={()=>a.settings({phase:'bingo'})}><Grid size={24}/>ビンゴへ切り替える<Arrow size={18}/></button><button className="secondary" onClick={()=>a.settings({phase:'after'})}><Flag size={24}/>終演後へ切り替える<Arrow size={18}/></button>{a.state.settings.phase==='bingo'?<div className="bingo-admin"><Title>番号抽選</Title><p className="draw-number">{a.state.drawn.at(-1)??'–'}</p><Primary disabled={a.state.drawn.length>=75||!!a.room.busy} onClick={()=>void a.send('draw')}>{a.room.busy==='draw'?'抽選中…':a.state.drawn.length>=75?'抽選終了':'次の番号を抽選'}</Primary><p className="micro">同じ抽選回の申告は同着として確認します。</p>{a.state.claims.length?a.state.claims.map(c=><div className="winner-row" key={c.personId}><strong>{c.nickname}</strong><span>第{c.draw}回</span><button disabled={c.status==='confirmed'} onClick={()=>a.attempt(()=>void a.send('confirm',{winner:c.personId}))}>{c.status==='confirmed'?'当選確定':'当選を確定'}</button></div>):<Empty>ビンゴの申告を待っています。</Empty>}<p>当選確定 {a.state.claims.filter(c=>c.status==='confirmed').length} / 4名</p></div>:null}<Title>受付・公開の設定</Title><div className="settings-list">{rows.map(({key,label,Icon})=><button key={key} onClick={()=>{a.settings({[key]:!a.state.settings[key]},()=>a.notify(label+'の設定を変更しました'))}}><Icon size={23}/><span>{label}</span><strong className={a.state.settings[key]?'on':'off'}>{key==='albumVisible'?(a.state.settings[key]?'公開中':'非公開'):(a.state.settings[key]?'受付中':'終了')}</strong><Arrow size={16}/></button>)}</div><ErrorLine/>{a.cloud.enabled?<GoogleFileField kind="album" accept="image/*,video/*" className="secondary album-upload" onLocal={()=>{}} onSaved={()=>{a.settings({albumVisible:true});a.notify('写真・動画を保存しました')}} onError={a.setError}><Photo size={23}/>写真・動画を追加</GoogleFileField>:null}<LinkButton onClick={()=>{a.settings({phase:'after'});a.nav('live')}}>サンクスページを確認</LinkButton><LinkButton onClick={()=>{a.setSelected('team-1');a.nav('inbox')}}>チームへの感想を確認</LinkButton></section>}
function Inbox(){
 const a=useApp(),entries=inboxFor(a).reverse();
 return <section className="pad"><h1 className="page-title">チームに届いた感想</h1>
 <p className="privacy"><Lock size={22}/>{a.role==='admin'?'デモ全チームの感想です':a.state.teams.filter(t=>a.person.teamIds.includes(t.id)).map(t=>t.name).join('・')+' 宛て'}</p>
 <button className="sync-inbox" onClick={()=>void a.room.refresh()}><span>{a.room.problem?'接続を確認':'自動更新中'} ・ 更新する</span><strong>{entries.length}件</strong></button>
 {entries.length?entries.map(f=><article className="feedback-item" key={f.id}><strong>{a.state.teams.find(t=>t.id===f.teamId)?.name}　/　{f.nickname}</strong><p>{f.text}</p></article>):<Empty>まだ感想が届いていません。<br/>友人のスマホから対象チームに感想を送ると、ここに表示されます。</Empty>}</section>
}
function CloudAlbum({compact=false}:{compact?:boolean}){
 const a=useApp();const [files,setFiles]=useState<CloudFile[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 useEffect(()=>{let active=true;cloudCall({action:'listMedia'}).then(reply=>{if(active)setFiles(reply.files)}).catch(error=>{if(active)setError(error.message)}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[]);
 if(loading)return <p className="micro">写真・動画を読み込んでいます</p>;
 if(error)return <p className="error">{error}</p>;
 if(!files.length)return <Empty>写真・動画はただいま準備中です。</Empty>;
 return <div className={compact?'album-thumbs cloud-album':'album-grid cloud-album'}>{(compact?files.slice(0,2):files).map(file=><button key={file.fileId} aria-label={file.name+'を開く'} onClick={()=>{a.setMediaFile(file);a.setSheet('media')}}>{file.mimeType.startsWith('video/')?<span className="video-tile"><Play size={32} weight="fill"/><span>動画を見る</span></span>:<DriveImage src={'drive:'+file.fileId} alt={file.name}/>}{!compact?<span>{file.mimeType.startsWith('video/')?'動画　':''}{file.name}<Eye size={17}/></span>:null}</button>)}</div>
}
function Album(){const a=useApp();return <section className="pad"><h1 className="page-title">当日の写真・動画</h1><p className="intro">あのステージを、もう一度。</p>{a.state.settings.albumVisible?(a.cloud.enabled?<CloudAlbum/>:<div className="album-grid">{['/media/live-stage.webp','/media/finale.webp'].map((src,i)=><button key={src} onClick={()=>{a.setMedia(i);a.setSheet('media')}}><DriveImage src={src} alt={i===0?'ステージ写真':'フィナーレ写真'}/><span>{i===0?'ステージ':'フィナーレ'}<Eye size={17}/></span></button>)}</div>):<Empty>写真・動画はただいま準備中です。</Empty>}</section>}
function DemoMenu(){
 const a=useApp();
 const scene=(phase:Phase,feedbackOpen=true)=>{
  void a.send('scene',{patch:{phase,feedbackOpen},win:false},()=>{
   if(a.role==='admin'||a.role==='reception')a.switchRole('guest');
   a.setSheet(null);a.nav('live')
  })
 };
 return <div className="demo-menu"><p>{a.room.problem||'マイページの「QR・URL」をもう1台で読み取ると、受取・感想・進行が同期します。'}</p>
 <button className="sync-inbox" onClick={()=>a.switchRole('performer')}>友人にチケットを渡す</button>
 <button className="choose-cast" onClick={()=>{a.setSheet(null);a.nav('cast')}}>出演者・チームを選ぶ</button>
 <h3>利用者を切り替える</h3><div>{(['performer','guest','reception','admin'] as Role[]).map(r=><button key={r} aria-pressed={a.role===r} onClick={()=>a.switchRole(r)}>{roleNames[r]}</button>)}</div>
 <div className="game-modes">
 <a href="./?play=bingo" target="_blank" rel="noopener noreferrer">ひとりでビンゴを遊ぶ <Arrow size={17}/></a>
 <a href="./?screen=bingo&play=bingo" target="_blank" rel="noopener noreferrer">0球から投影する・参加QR <Arrow size={17}/></a>
 </div>
 <h3>イベントの進行</h3><ProjectionLink/><div><button onClick={()=>scene('live')}>上演中</button><button onClick={()=>scene('bingo')}>ビンゴを開始・再開</button><button onClick={()=>scene('after')}>終演後</button><button onClick={()=>scene('after',false)}>感想受付終了</button></div>
 <button className="restart-demo" disabled={!!a.room.busy} onClick={()=>void a.send('reset',{},()=>{a.setGuest(GUEST_ID);a.setDrafts({});a.setEdit(null);a.setToken('demo-invite-01');a.switchRole('performer');a.nav('live');a.notify('以前のQRを無効にして最初に戻しました')})}>デモを最初に戻す（以前のQRは無効）</button></div>
}
function InvitationShare(){
 const a=useApp(),field=useRef<HTMLTextAreaElement>(null),[selected,setSelected]=useState(false);
 return <div className="invite-share">
 <p>{demo?'もう1台のスマホで読み取ってください。受け取ると、この画面が自動で閉じます。':'このQRを友人に見せるか、URLを1人だけに送ってください。'}</p>
 <TicketQr value={a.copyUrl} label="友人の受取用QRコード"/>
 <p role="status">{selected?'URLを選択しました。端末のコピー操作を行ってください。':a.copyResult}</p>
 <textarea className="copy-url" ref={field} aria-label="友人に渡す受取URL" readOnly rows={4} value={a.copyUrl} onClick={e=>e.currentTarget.select()}/>
 <div><button onClick={()=>{field.current?.focus();field.current?.select();setSelected(true)}}>URLを選択</button>
 <button onClick={()=>a.setSheet(null)}>閉じる</button></div></div>
}
function AppSheet(){const a=useApp();const [pass,setPass]=useState(''),[videoUrl,setVideoUrl]=useState(''),[videoError,setVideoError]=useState('');useEffect(()=>{setVideoUrl('');setVideoError('');if(a.sheet!=='media'||!participantMode()||!a.mediaFile?.mimeType.startsWith('video/'))return;let active=true;cloudCall({action:'getMedia',fileId:a.mediaFile.fileId}).then(r=>{if(active)setVideoUrl(r.dataUrl)}).catch(e=>{if(active)setVideoError(e.message)});return()=>{active=false}},[a.sheet,a.mediaFile]);const awaiting=a.sheet?.endsWith('Done')&&a.cloud.enabled&&!a.cloud.settled;const titles={card:'ビンゴカード',demo:'デモ操作',surveyDone:'ご回答ありがとうございました',claimDone:'チケットを受け取りました',editDone:'変更を保存しました',editorLogin:'チーム編集にログイン',copy:a.copyLabel+'の受取用QR',media:a.mediaFile?.mimeType.startsWith('video/')?'当日の動画':'当日の写真'};return <BottomSheet open={a.sheet!==null} onOpenChange={open=>{if(!open){a.keyboard.hide();a.setSheet(null);a.setError('');setPass('')}}} title={awaiting?(a.cloud.status==='error'?'保存を確認してください':'保存しています'):a.sheet?titles[a.sheet]:''} description={a.sheet==='editorLogin'?a.team.name:'RE:VIBE'} snap={a.sheet==='card'?.93:a.sheet==='demo'?.86:a.sheet==='media'?.8:a.sheet==='copy'?.84:.5}>{a.sheet==='card'?<Bingo compact/>:demo&&a.sheet==='demo'?<DemoMenu/>:awaiting?<div className="success-content cloud-waiting"><p role={a.cloud.status==='error'?'alert':'status'}>{a.cloud.status==='error'?a.cloud.message:'保存が完了するまで、画面を開いたままお待ちください。'}</p>{a.cloud.status==='error'?<>{!a.cloud.needsReload?<Primary onClick={()=>a.cloud.retry()}>保存を再試行</Primary>:null}<LinkButton onClick={()=>{a.setSheet(null);void a.cloud.reload()}}>最新の状態を再読込</LinkButton></>:<span className="saving-dot" aria-label="保存中"/>}</div>:a.sheet?.endsWith('Done')?<div className="success-content"><Done size={62}/><p>{a.sheet==='surveyDone'?'次のステージにつながる声を、ありがとうございます。':a.sheet==='claimDone'?'電子チケットを受付で見せてください。「いま」からチームに感想を送れます。':(a.cloud.enabled?'変更を保存しました。':'デモ内に変更を保存しました。')}</p><Primary onClick={()=>{const dest:Page=a.sheet==='claimDone'?'ticket':a.sheet==='editDone'?'my':'live';a.setSheet(null);a.nav(dest)}}>{'閉じる'}</Primary></div>:a.sheet==='editorLogin'?<><Field id="editor-password" label="チームのパスワード" value={pass} onChange={setPass} type="password"/><ErrorLine/><Primary onClick={()=>{if(pass!=='1111'){a.setError('パスワードを確認してください。');return}a.keyboard.hide();a.setEdit({...a.team,members:[...a.team.members]});a.setSheet(null);setPass('');a.nav('editor')}}>編集画面を開く</Primary></>:a.sheet==='copy'?<InvitationShare/>:a.sheet==='media'?(a.cloud.enabled&&a.mediaFile?<>{a.mediaFile.mimeType.startsWith('video/')?participantMode()?(videoUrl?<video controls playsInline src={videoUrl} style={{width:'100%'}}/>:<p className={videoError?'error':'micro'}>{videoError||'動画を読み込んでいます'}</p>):<a className="secondary" href={a.mediaFile.url} target="_blank" rel="noreferrer">Googleドライブで動画を開く<Arrow size={18}/></a>:<DriveImage className="media-full" src={'drive:'+a.mediaFile.fileId} alt={a.mediaFile.name}/>}<p className="micro">{a.mediaFile.name}</p></>:<DriveImage className="media-full" src={a.media===0?'/media/live-stage.webp':'/media/finale.webp'} alt="イベント写真"/>):null}</BottomSheet>}
function PreviewPanel(){const a=useApp();if(participantMode()||demo)return null;const rehearsal=a.cloud.enabled&&a.cloud.environment==='test'&&a.state.people.find(p=>p.id==='performer-rehearsal');return createPortal(<aside className="preview-panel" aria-label="プレビュー操作"><p className="preview-kicker">{a.cloud.enabled?'GOOGLE CONNECTION TEST':'INTERACTIVE PREVIEW'}</p><h1>RE:VIBE</h1><p>2027.01.30 / 黒 × ネオン</p><div className="preview-notice">{a.cloud.enabled?<><strong>{a.cloud.environment==='test'?'Google連携テスト・運営者のみ':'本番用台帳・運営者のみ'}</strong><p className={'cloud-status '+a.cloud.status} role="status">{a.cloud.message}</p><button disabled={a.cloud.status==='saving'} onClick={()=>a.cloud.reload()}>最新を再読込</button>{a.cloud.status==='error'&&a.cloud.loaded&&!a.cloud.needsReload?<button onClick={()=>a.cloud.retry()}>保存を再試行</button>:null}</>:<>仮データでの操作確認版です。<br/>スプシ・Driveには未接続です。<br/>チケットURL・QRはデモ用です。</>}</div><fieldset className="preview-control-group" disabled={a.cloud.enabled&&!a.cloud.loaded}><h2>利用者を切り替える</h2><div className="preview-roles">{(['guest','performer','reception','admin'] as Role[]).map(r=><button key={r} className={a.role===r&&(r!=='performer'||a.performer===PERFORMER_ID)?'chosen':''} onClick={()=>{a.setPerformer(PERFORMER_ID);a.switchRole(r)}}>{roleNames[r]}</button>)}{rehearsal?<button className={a.role==='performer'&&a.performer===rehearsal.id?'chosen':''} onClick={()=>{a.setPerformer(rehearsal.id);a.switchRole('performer')}}>出演者・{rehearsal.name}</button>:null}</div><h2>イベントの状態</h2><div className="preview-scenes">{([{phase:'live',label:'上演中'},{phase:'bingo',label:'ビンゴ'},{phase:'after',label:'終演後・感想受付中'},{phase:'after',label:'感想受付終了'}] as {phase:Phase;label:string}[]).map((s,i)=><button key={s.label} onClick={()=>{a.settings({phase:s.phase,feedbackOpen:i!==3});a.nav('live')}}>{s.label}<Arrow size={15}/></button>)}</div><button className="preview-invite preview-bingo-example" onClick={()=>{a.setState(s=>({...s,settings:{...s.settings,phase:'bingo'},drawn:[...(s.cards[a.person.id]?.[0]??CARD[0])],claims:[]}));a.nav('live')}}>ビンゴ成立例を開く<Arrow size={15}/></button><h2>チケットの受け取り</h2><button className="preview-invite" onClick={()=>{a.setToken('demo-invite-01');a.nav('claim')}}>未配布チケットを開く<Arrow size={15}/></button><button className="preview-reset" disabled={a.cloud.enabled&&a.cloud.status==='saving'} onClick={()=>{if(a.cloud.enabled){if(a.cloud.environment!=='test'){a.notify('本番用の台帳は初期化できません');return;}void a.cloud.reset()?.catch(error=>a.notify(error.message));a.setGuest(GUEST_ID);a.switchRole('guest');return;}a.setState(seedState());a.setDrafts({});a.setEdit(null);a.setToken('demo-invite-01');a.setGuest(GUEST_ID);a.switchRole('guest');a.nav('live');a.notify('プレビューを初期状態に戻しました')}}>プレビューを最初に戻す</button></fieldset><small>実際の参加者情報は入力せず、<br/>仮の名前・パスワードでお試しください。</small></aside>,document.body)}
function Screen(){const a=useApp();switch(a.page){case 'cast':return <CastPicker/>;case 'live':return <Home/>;case 'program':return <Program/>;case 'team':return <TeamDetail/>;case 'my':return <MyPage/>;case 'ticket':return <TicketPage/>;case 'claim':return <ClaimForm key="claim"/>;case 'login':return <ClaimForm key="login" login/>;case 'bingo':return <Bingo/>;case 'survey':return <SurveyForm/>;case 'editor':return <TeamEditor/>;case 'reception':return <Reception/>;case 'admin':return <Admin/>;case 'inbox':return <Inbox/>;default:return <Album/>}}
export default function Prototype(){const app=useEventApp(),{device,handset}=useMobileDevice(),insets=useKeyboardInsets(),{screenRef}=useScreenPortal();useEffect(()=>{const screen=screenRef.current;if(!screen)return;const keepViewport=()=>{if(screen.scrollTop||screen.scrollLeft){screen.scrollTop=0;screen.scrollLeft=0}};keepViewport();screen.addEventListener('scroll',keepViewport);return()=>screen.removeEventListener('scroll',keepViewport)},[screenRef]);const requiresLogin=participantMode()&&!app.auth;const footer=!app.room.ended&&!requiresLogin&&!['survey','claim','login','editor','reception','admin','inbox','cast'].includes(app.page);return <AppContext.Provider value={app}><PreviewPanel/><div className="event-shell" style={{'--event-safe-top':handset?'env(safe-area-inset-top, 0px)':device.geometry.safeArea.top+'px','--event-safe-bottom':handset?(insets.isKeyboardVisible?'0px':'env(safe-area-inset-bottom, 0px)'):(device.platform==='ios'&&!insets.isKeyboardVisible?device.geometry.safeArea.bottom:0)+'px'} as CSSProperties}>{practice?<PracticeScreen/>:<><Header/><MobileScroll key={app.page} className={'event-scroll '+(footer?'with-footer':'no-footer')}><main className={'event-main page-'+app.page}>{app.room.ended?<section className="pad"><h1 className="page-title">チケットのご案内</h1><p>{app.room.ended}</p></section>:requiresLogin?<ClaimForm login={app.page!=='claim'}/>:app.cloud.loaded?<Screen/>:<section className="pad connection-loading"><h1 className="page-title">RE:VIBE</h1><p>{app.cloud.message||'読み込んでいます'}</p><button className="secondary" onClick={()=>app.cloud.reload()}>再読込</button></section>}</main></MobileScroll>{footer&&!insets.isKeyboardVisible?<Footer/>:null}{app.room.problem&&!app.room.ended?<button className="event-toast sync-error" onClick={()=>void app.room.refresh()}>{app.room.problem}</button>:null}{!app.sheet&&app.cloud.enabled&&app.cloud.loaded&&!app.cloud.settled?<div className={'event-toast cloud-save-message '+(app.cloud.status==='error'?'save-error':'')} role={app.cloud.status==='error'?'alert':'status'} style={{bottom:Math.max(82,insets.bottomInset+12)}}><span>{app.cloud.status==='error'?app.cloud.message:'保存しています…'}</span>{app.cloud.status==='error'?<>{!app.cloud.needsReload?<button onClick={()=>app.cloud.retry()}>再試行</button>:null}<button onClick={()=>app.cloud.reload()}>再読込</button></>:null}</div>:!app.sheet&&app.toast?<div className="event-toast" role="status" style={{bottom:Math.max(82,insets.bottomInset+12)}}><Done size={19}/>{app.toast}</div>:null}</>}</div>{!practice?<AppSheet/>:null}</AppContext.Provider>}
