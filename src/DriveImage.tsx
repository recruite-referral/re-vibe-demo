import {useEffect,useState} from 'react';
import {cloudCall,cloudEnabled} from './cloud-sync';
const cache=new Map<string,string>();
export function DriveImage({src,alt='',className=''}:{src:string;alt?:string;className?:string}){
 const [url,setUrl]=useState(''),[error,setError]=useState('');
 useEffect(()=>{let active=true;setError('');setUrl('');if(!src.startsWith('drive:'))return;const id=src.slice(6),cached=cache.get(id);if(cached){setUrl(cached);return;}if(!cloudEnabled()){setError('Googleへの接続後に写真を表示します');return;}cloudCall({action:'getImage',fileId:id}).then(reply=>{cache.set(id,reply.dataUrl);if(active)setUrl(reply.dataUrl)}).catch(error=>{if(active)setError(error.message)});return()=>{active=false}},[src]);
 if(src.startsWith('drive:')&&!url)return <div className={'image-loading '+className} role="status">{error||'写真を読み込んでいます'}</div>;
 return <img className={className} src={src.startsWith('drive:')?url:window.__REVIBE_ASSETS__?.[src]||src} alt={alt}/>;
}
