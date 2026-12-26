import {useState,type ReactNode} from 'react';
import {cloudEnabled,cloudUpload,type CloudFile} from './cloud-sync';
export function GoogleFileField({kind,teamId='',accept,children,className='',onLocal,onSaved,onError,onBusy}:{kind:'photo'|'music'|'album';teamId?:string;accept:string;children:ReactNode;className?:string;onLocal:(file:File)=>void;onSaved:(file:CloudFile)=>void;onError:(message:string)=>void;onBusy?:(busy:boolean)=>void}){
 const [busy,setBusy]=useState(false),[status,setStatus]=useState(''),[failed,setFailed]=useState(false);
 return <form className="google-file-field" onSubmit={event=>event.preventDefault()}>
  <input type="hidden" name="environment" value={window.__REVIBE_CLOUD__?.environment||'test'}/><input type="hidden" name="kind" value={kind}/><input type="hidden" name="teamId" value={teamId}/>
  <label className={className} aria-disabled={busy} onClick={event=>{if(busy)event.preventDefault()}}>{busy?'Googleに保存しています…':children}<input name="file" type="file" accept={accept} onChange={async event=>{
   const input=event.currentTarget,file=input.files?.[0],form=input.form;if(!file||!form)return;
   setFailed(false);setStatus(file.name+' を選択しました');
   if(file.size>50*1024*1024){const message='50MB以下のファイルを選んでください。';setStatus(message);setFailed(true);onError(message);input.value='';return;}
   if(!cloudEnabled()){onLocal(file);return;}
   setBusy(true);onBusy?.(true);
   try{const result=await cloudUpload(form);onSaved(result as CloudFile);setStatus(file.name+' をDriveに保存しました');}
   catch(error){const message=(error as Error).message;setStatus(message);setFailed(true);onError(message);}
   finally{setBusy(false);onBusy?.(false);input.value='';}
  }}/></label>
  {status?<p className={'upload-status'+(failed?' error':'')} role={failed?'alert':'status'}>{status}</p>:null}
 </form>
}
