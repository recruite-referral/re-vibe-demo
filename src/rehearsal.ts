import {seedState,claimTicket,type EventState} from './event-domain.ts';

type Mode={environment:string;ownerOnly:boolean;query?:string;appUrl?:string};
export function isDemo(config:Mode|undefined=typeof window==='undefined'?undefined:window.__REVIBE_CLOUD__){
 return config?.environment==='test'&&config.ownerOnly===false&&new URLSearchParams(config.query).get('view')==='demo';
}
export function freshDemo(){
 return seedState();
}
export function sampleReceipt(state:EventState,token:string){
 const ticket=state.tickets.find(t=>t.id.startsWith('G-')&&t.token===token);
 if(!ticket)throw new Error('このデモ券は見つかりません。');
 const name='ゲスト '+ticket.id.slice(2);
 const guest={id:'sample-'+ticket.id,name,nickname:name,teamIds:[]};
 const next=claimTicket(state,token,guest,{salt:'',hash:''});
 delete next.credentials[token]; // Sample guests are never accounts.
 return {next,guest};
}
export function inviteLink(config:Mode|undefined,token:string,localUrl:string){
 if(!token||config&&!config.appUrl)throw new Error('配布用URLを取得できません。再読込してください。');
 const url=new URL(config?.appUrl||localUrl);
 url.search='';url.hash='';
 if(config)url.searchParams.set('env',config.environment);
 url.searchParams.set('view',isDemo(config)?'demo':'claim');
 url.searchParams.set('ticket',token);
 return url.toString();
}
