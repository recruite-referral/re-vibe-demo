import {isDemo} from './rehearsal.ts';
import {useEffect,useRef,useState,type Dispatch,type SetStateAction} from 'react';
import {participantMode,sessionFields} from './participant-auth.ts';
import type {EventState} from './event-domain';

export type CloudStatus='loading'|'saved'|'saving'|'error';
type Reply={ok:boolean;state?:EventState;revision?:number;error?:{code:string;message:string}};
type Runner={withSuccessHandler:(handler:(value:any)=>void)=>Runner;withFailureHandler:(handler:(error:any)=>void)=>Runner;revibeApi:(request:unknown)=>void;revibeUpload:(form:HTMLFormElement)=>void};
declare global{interface Window{google?:{script?:{run:Runner}};__REVIBE_CLOUD__?:{environment:'test'|'production';ownerOnly:boolean;appUrl:string;rootUrl:string;query?:string};__REVIBE_ASSETS__?:Record<string,string>}}
export function cloudEnabled(){return typeof window!=='undefined'&&!!window.__REVIBE_CLOUD__&&!isDemo();}
export function cloudCall(request:Record<string,unknown>):Promise<any>{
 return new Promise((resolve,reject)=>{
  if(isDemo()){reject(new Error('デモはこの画面内でのみ動作します。'));return;}
  const runner=window.google?.script?.run;if(!runner){reject(new Error('Googleとの接続がありません。'));return;}
  runner.withSuccessHandler((reply:Reply)=>{if(!reply.ok){if(reply.error?.code==='AUTH_REQUIRED')window.dispatchEvent(new Event('revibe-session-expired'));reject(Object.assign(new Error(reply.error?.message||'保存できませんでした。'),{code:reply.error?.code}));return;}resolve(reply)}).withFailureHandler((error:any)=>reject(new Error(error?.message||'通信できませんでした。'))).revibeApi({...request,...(participantMode()?{channel:'participant',...sessionFields()}:{}),environment:window.__REVIBE_CLOUD__?.environment||'production'});
 });
}
export async function cloudUpload(form:HTMLFormElement):Promise<{image:string;name:string;fileId:string;mimeType:string;url:string}>{
 const input=form.elements.namedItem('file') as HTMLInputElement|null,file=input?.files?.[0];if(!file)throw new Error('ファイルを選んでください。');
 const dataUrl=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(new Error('ファイルを読み込めませんでした。'));reader.onload=()=>resolve(String(reader.result));reader.readAsDataURL(file)});
 const value=(name:string)=>(form.elements.namedItem(name) as HTMLInputElement|null)?.value||'';
 const reply=await cloudCall({action:'uploadFile',kind:value('kind'),teamId:value('teamId'),file:{name:file.name,mimeType:file.type||'application/octet-stream',base64:dataUrl.slice(dataUrl.indexOf(',')+1)}});
 return reply.file;
}
export type CloudFile={id:string;image:string;name:string;fileId:string;mimeType:string;size:number;url:string};
export class SnapshotSync{
 revision=0;loaded=false;private accepted='';private queued:EventState|null=null;private job:{state:EventState;fingerprint:string;requestId:string}|null=null;private busy=false;private closed=false;private timer:ReturnType<typeof setTimeout>|null=null;private conflict=false;private loading=false;
 private transport:(request:Record<string,unknown>)=>Promise<any>;private apply:(state:EventState)=>void;private report:(status:CloudStatus,message:string)=>void;private delay:number;
 constructor(transport:(request:Record<string,unknown>)=>Promise<any>,apply:(state:EventState)=>void,report:(status:CloudStatus,message:string)=>void,delay=500){this.transport=transport;this.apply=apply;this.report=report;this.delay=delay;}
 get needsReload(){return this.conflict;}
 isSaved(state:EventState){return this.loaded&&!this.job&&!this.queued&&JSON.stringify(state)===this.accepted;}
 async load(){if(this.loading)return;if(this.busy){this.report('error','保存完了後に再読込してください。');return;}this.loading=true;this.loaded=false;if(this.timer){clearTimeout(this.timer);this.timer=null;}this.report('loading','読み込んでいます');try{const reply=await this.transport({action:'getState'});if(this.closed)return;this.revision=reply.revision;this.accepted=JSON.stringify(reply.state);this.queued=null;this.job=null;this.conflict=false;this.loaded=true;this.apply(reply.state);this.report('saved','読み込みました');}catch(error){if(!this.closed)this.report('error',(error as Error).message);}finally{this.loading=false;}}
 observe(state:EventState){if(!this.loaded||this.closed||this.conflict)return;const text=JSON.stringify(state);if(text===this.job?.fingerprint){this.queued=null;return;}if(text===this.accepted&&!this.job){this.queued=null;if(this.timer)clearTimeout(this.timer);this.report('saved','保存しました');return;}this.queued=structuredClone(state);this.report('saving','保存しています');if(this.timer)clearTimeout(this.timer);this.timer=setTimeout(()=>{this.timer=null;void this.flush()},this.delay);}
 async flush(){
  if(this.busy||this.closed||this.conflict||this.loading)return;
  if(!this.job){if(!this.queued)return;const state=this.queued;this.queued=null;this.job={state,fingerprint:JSON.stringify(state),requestId:crypto.randomUUID()};}
  this.busy=true;this.report('saving','保存しています');const job=this.job;
  try{const reply=await this.transport({action:'saveState',state:job.state,expectedRevision:this.revision,requestId:job.requestId});if(this.closed)return;this.revision=reply.revision;this.accepted=job.fingerprint;this.job=null;if(this.queued&&JSON.stringify(this.queued)===this.accepted)this.queued=null;this.report('saved','保存しました');}
  catch(error){if(this.closed)return;this.conflict=(error as any).code==='CONFLICT';this.report('error',(error as Error).message);}
  finally{this.busy=false;if(!this.closed&&!this.conflict&&!this.job&&this.queued)void this.flush()}
 }
 async reset(){if(this.busy)throw new Error('保存完了後にリセットしてください。');const reply=await this.transport({action:'resetTest'});this.revision=reply.revision;this.accepted=JSON.stringify(reply.state);this.queued=null;this.job=null;this.conflict=false;this.apply(reply.state);this.report('saved','テストデータを初期化しました');}
 close(){this.closed=true;if(this.timer)clearTimeout(this.timer);}
}
export function useCloudState(state:EventState,setState:Dispatch<SetStateAction<EventState>>,sessionKey='owner'){
 const enabled=cloudEnabled(),ref=useRef<SnapshotSync|null>(null);const [status,setStatus]=useState<CloudStatus>('loading'),[message,setMessage]=useState(''),[loaded,setLoaded]=useState(false);
 useEffect(()=>{if(!enabled||!sessionKey){setLoaded(false);return;}const sync=new SnapshotSync(cloudCall,value=>{setState(value);setLoaded(true)},(status,message)=>{setStatus(status);setMessage(message)});ref.current=sync;void sync.load();return()=>sync.close()},[enabled,setState,sessionKey]);
 useEffect(()=>{if(enabled&&sessionKey)ref.current?.observe(state)},[state,enabled,sessionKey]);
 return {enabled,status,message,needsReload:!!ref.current?.needsReload,settled:!enabled||!!ref.current?.isSaved(state),loaded:!enabled||loaded&&!!ref.current?.loaded,environment:typeof window!=='undefined'?window.__REVIBE_CLOUD__?.environment:'test',reload:()=>ref.current?.load(),retry:()=>ref.current?.flush(),reset:()=>ref.current?.reset()};
}
