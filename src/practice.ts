import type {EventState} from './event-domain.ts';

// This mode has its own room. The event, program and invitation state are kept separate.
// Five balls are already in every new demo. Release them individually after five
// distinct, randomly drawn cues. The practice-only scene index counts those releases.
// All shown results are present on the server, so existing mark and claim checks apply.
const samples=[6,18,34,50,63];
// Use the first two server draws to place the five cues differently each game.
// Every phone can replay this mapping using only the shared number history.
function gameCues(rolls:number[]){
 if(rolls.length<2)return [];
 const pool=Array.from({length:75},(_,i)=>i+1).filter(n=>!samples.includes(n)&&n!==rolls[0]&&n!==rolls[1]);
 let sequence=rolls[0]*76+rolls[1];
 return samples.map(()=>{
   sequence=(Math.imul(sequence,1664525)+1013904223)>>>0;
   return pool.splice(Math.floor(sequence/4294967296*pool.length),1)[0];
 });
}
export function practiceRound(raw:number[],released:number){
 if(samples.some((n,i)=>n!==raw[i]))throw Error('デモの初期番号が変わりました。再度お試しください。');
 const shown:number[]=[],cues=gameCues(raw.slice(samples.length));
 let used=0,next=false;
 for(const n of raw.slice(samples.length)){
   shown.push(n);
   const index=cues.indexOf(n);
   if(index!==-1){
     if(used<released){shown.push(samples[index]);used++}
     else next=true;
   }
 }
 return {shown,next:next?used+1:0};
}
export function practiceState(state:EventState){
 const {shown}=practiceRound(state.drawn,state.settings.current);
 const visible=new Set([0,...shown]);
 const marks=Object.fromEntries(Object.entries(state.marks).map(([id,values])=>[id,values.filter(n=>visible.has(n))]));
 const claims=state.claims.map(c=>({...c,draw:practiceRound(state.drawn.slice(0,c.draw),state.settings.current).shown.length}));
 return {...state,drawn:shown,marks,claims};
}
export function nextPracticeAction(state:EventState){
 const {next}=practiceRound(state.drawn,state.settings.current);
 return next?{cmd:'scene',patch:{phase:'bingo',current:next}}:{cmd:'draw'};
}
export function nextTicket(state:EventState,links:string[],practice:boolean,base:string){
 const available=state.tickets.filter(t=>t.performerId===state.activePerformer&&t.token&&!t.personId);
 const ticket=available.find(t=>links[Number(t.token.slice(-1))-1]);
 if(!ticket)return null;
 const url=new URL('./',base);
 url.searchParams.set('ticket',ticket.token);
 if(practice)url.searchParams.set('play','bingo');
 url.hash='join='+links[Number(ticket.token.slice(-1))-1];
 return {url:url.href,remaining:available.length};
}
