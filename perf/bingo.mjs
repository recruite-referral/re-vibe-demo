// Only synthetic, short-lived rooms on our demo. No environment-provided URL, IDs or secrets.
import {readMarks,toggleMark} from '../src/card-marks.ts';
import {nextPracticeAction,practiceState} from '../src/practice.ts';
import {isBingo} from '../src/event-domain.ts';
import {appendFileSync} from 'node:fs';
import {setTimeout as pause} from 'node:timers/promises';
const origin='https://recruite-referral.github.io';
const endpoint='https://re-vibe-demo.tsuguaki-toya.chatgpt.site/api/pages-demo';
const capacity=process.env.BINGO_QA==='capacity';
const uuid=()=>crypto.randomUUID();
const owner={owner:uuid()};
const report=s=>{
  console.log(s);
  if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,s+'\n\n');
};
let total=0,errors=0,active=0,peak=0,halt=false;
async function api(who,cmd,fields={},cleanup=false){
 if(!cleanup&&(halt||total>=3800))throw Error('safety stop');
 total++;active++;peak=Math.max(peak,active);
 try{
   const response=await fetch(endpoint,{method:'POST',redirect:'error',credentials:'omit',
     headers:{'Content-Type':'application/json',Origin:origin},
     body:JSON.stringify({...who,cmd,op:uuid(),...fields}),signal:AbortSignal.timeout(9000)});
   if(!response.ok){
     if(response.status===429||response.status===403)halt=true;
     throw Error(cmd+' HTTP '+response.status)
   }
   const data=await response.json();
   if(data.error)throw Error(cmd+' rejected');
   return data;
 }catch(e){
   errors++;
   if(errors>=8)halt=true;
   throw new Error(/^(open|program|cast|claim|read|draw|reset|mark|bingo|scene|confirm) (HTTP \d+|rejected)$/.test(e.message)?e.message:cmd+' '+e.name);
 }finally{active--}
}
let room;
async function host(cmd,fields={},cleanup=false){
 const res=await api(owner,cmd,{actor:room?.state?.activePerformer||'cast-1',first:room?.links?.[0],...fields},cleanup);
 if(res.state)room=res;
 return res;
}
async function receive(slot){
 const who={slot,device:uuid(),invite:room.links[slot-1]};
 const offered=await api(who,'open',{rev:0});
 if(!offered.offer||!offered.offer.token)throw Error('ticket not offered');
 const result=await api(who,'claim',{actor:'preview-guest'});
 if(!result.personId||!result.state?.cards?.[result.personId])throw Error('card not issued');
 return {who,id:result.personId,rev:result.rev,card:result.state.cards[result.personId]};
}
function digest(series){
 const data=series.slice().sort((a,b)=>a-b);
 const at=p=>Math.round(data[Math.max(0,Math.ceil(data.length*p)-1)]||0);
 return 'p50='+at(.50)+' p95='+at(.95)+' p99='+at(.99)+' max='+at(1)+' ms';
}
const period=2300;
async function exercise(roster){
 const users=[];
 let enrolled=0;
 // 63 actual cast cards + 187 independent guests, all in one demo.
 // Performer reads use the same organizer identity, as in the demo.
 for(const [member,team] of roster){
  if(enrolled===63)break;
  if(member!==room.state.activePerformer)await host('cast',{member,team});
  const card=room.state.cards[member];
  if(!card)throw Error('performer card missing');
  enrolled++;
  users.push({id:member,who:owner,rev:room.rev,card});
  for(let slot=1;slot<=3&&users.length<250;slot++)users.push(await receive(slot));
  if(enrolled%10===0)report('Setup: '+users.length+' cards.');
 }
 if(users.length!==250)throw Error('room below 250');
 await host('scene',{patch:{phase:'bingo',current:0},win:false});
 if(practiceState(room.state).drawn.length)throw Error('expected zero balls');
 if(new Set(users.map(u=>u.id)).size!==250||new Set(users.map(u=>u.card.flat().join(','))).size!==250
   ||users.some(u=>u.card.flat().join(',')!==room.state.cards[u.id]?.flat().join(',')))throw Error('card mismatch');
 report('RESULT 250 different cards in one room. 187 independent invitations, 63 cast reads sharing the host identity.');
 let count=0;
 const queue=async (user,requireUpdate)=>{
  const start=performance.now();
  const next=await api(user.who,'read',{rev:user.rev});
  const elapsed=performance.now()-start;
  if(next.rev<user.rev||(requireUpdate&&!next.state)||(!next.state&&!next.same))throw Error('stale');
  if(next.state&&(practiceState(next.state).drawn.join(',')!==practiceState(room.state).drawn.join(',')||
   next.state.cards[user.id]?.flat().join(',')!==user.card.flat().join(',')))throw Error('state mismatch');
  user.rev=next.rev;
  count++;
  return elapsed;
 };
 async function group(people,task,label){
   const all=await Promise.allSettled(people.map(task));
   const success=all.filter(v=>v.status==='fulfilled').map(v=>v.value);
   const failed=all.length-success.length;
   report('RESULT '+label+' OK '+success.length+'/'+all.length+' '+digest(success));
   if(failed)throw Error('read failures '+failed+' '+all.find(v=>v.status==='rejected').reason.message);
   if(success.filter(t=>t>4500).length>success.length*.1){
     report('WARNING: '+label+' over 4500 ms. Stopping load.');
     if(label!=='4 concurrent bingo claims')throw Error('high latency stop');
     // This is the final burst. Keep the evidence, then verify the four completed writes serially.
     await pause(5000);
   }
 }
 for(const size of [10,50,100,250]){
   await group(users.slice(0,size),u=>queue(u,false),'ramp '+size);
   await pause(period);
 }
 const draw=async()=>{
  const before=practiceState(room.state).drawn;
  const start=performance.now();
  const {cmd,...params}=nextPracticeAction(room.state);
  await host(cmd,params);
  const after=practiceState(room.state).drawn;
  if(after.length!==before.length+1||before.includes(after.at(-1))||before.join(',')!==after.slice(0,-1).join(','))throw Error('draw failed');
  return Math.round(performance.now()-start);
 };
 const drawMs=await draw();
 await group(users,u=>queue(u,true),'synchronized draw (host '+drawMs+' ms)');
 await pause(period);
 // Clients in the field poll at different offsets. Keep those offsets for six cycles.
 const latency=[],propagation=[],server=[];
 let published=performance.now();
 for(let k=0;k<6;k++){
   const change=k%2===0;
   if(change){server.push(await draw());published=performance.now()}
   const base=performance.now();
   await group(users,async(u,i)=>{
     await pause(Math.max(0,base+period*i/users.length-performance.now()));
     const t=await queue(u,change);
     latency.push(t);
     if(change)propagation.push(performance.now()-published);
     return t;
   },(change?'draw ':'idle ')+(k+1));
 }
 report('RESULT periodic reads '+latency.length+': '+digest(latency));
 report('RESULT phone update after confirmed draw '+propagation.length+': '+digest(propagation));
 report('RESULT host draw durations in ms: '+[drawMs,...server].join(', ')+'. Verified reads '+count+'.');
 // Marks are now local. Exercise the same logic plus a JSON round trip per virtual user.
 const start=performance.now();
 const marks=users.map(u=>{
   const n=u.card.flat().find(Boolean);
   const drawn=[...new Set([...room.state.drawn,n])];
   const saved=JSON.parse(JSON.stringify(toggleMark(u.card,drawn,[0],n)));
   return readMarks(u.card,drawn,[0],saved).includes(n);
 });
 if(marks.some(v=>!v))throw Error('mark restore');
 report('RESULT simulated local marks: '+marks.length+' round trips, '+Math.ceil(performance.now()-start)+' ms combined; no API writes.');
 let winners=[];
 for(let i=0;i<55;i++){
   const called=practiceState(room.state).drawn;
   winners=users.filter(u=>u.who!==owner&&isBingo(u.card,called)).slice(0,4);
   if(winners.length>=4)break;
   await draw();
 }
 if(winners.length<4)throw Error('not enough winners');
 await group(winners,async u=>{
   const start=performance.now();
   await api(u.who,'bingo',{actor:u.id});
   return performance.now()-start;
 },'4 concurrent bingo claims');
 await host('read',{rev:0});
 if(!winners.every(u=>room.state.claims.some(c=>c.personId===u.id)))throw Error('missing claim');
 for(const winner of winners)await host('confirm',{winner:winner.id});
 for(const u of winners){
   const end=await api(u.who,'read',{rev:u.rev});
   if(!end.state?.claims.some(c=>c.personId===u.id&&c.status==='confirmed'))throw Error('confirmation missing');
   if(practiceState(end.state).drawn.join(',')!==practiceState(room.state).drawn.join(','))throw Error('claim count mismatch');
 }
 report('RESULT all 4 claims persisted and confirmed after unscripted draws.');
}

async function run(){
 const program=await api({},'program');
 const roster=new Map();
 program.lineup.forEach((t,i)=>t.dancers.forEach(([id])=>roster.set('cast-'+id,'team-'+(i+1))));
 report('Program: '+program.lineup.length+' teams, '+roster.size+' performers.');
 await host('open',{rev:0});
 if(!room||room.state.feedback.length||room.state.claims.length||room.state.tickets.some(t=>t.performerId&&t.personId))throw Error('expected empty room');
 const start=room.state.drawn.length;
 report('Fresh room: '+start+' balls, '+room.links.length+' guest tickets per performer.');
 if(capacity)return exercise(roster);
 const guest=await receive(1);
 const [member,team]=[...roster].find(([id])=>id!==room.state.activePerformer);
 await host('cast',{member,team});
 const guest2=await receive(1);
 await host('scene',{patch:{phase:'bingo'},win:false});
 const afterStart=room.state.drawn.length;
 await host('draw');
 const seen=await api(guest.who,'read',{rev:guest.rev});
 if(!seen.state||seen.state.drawn.at(-1)!==room.state.drawn.at(-1))throw Error('guest sync');
 report('Start: '+afterStart+' balls. After draw: '+room.state.drawn.length+'. Two performers, '+Object.keys(room.state.cards).length+' cards on host, '+Object.keys(seen.state.cards).length+' cards on guest. Guest sees '+Object.keys(seen.state.settings).join(', ')+'.');
 await host('scene',{patch:{phase:'live'}});
 await host('scene',{patch:{phase:'bingo'},win:false});
 report('Resume: '+room.state.drawn.length+' balls, '+room.state.tickets.length+' tickets retained, '+(await api(guest2.who,'read',{rev:guest2.rev})).state.drawn.length+' on second phone.');

}
try{await run()}catch(e){report('Stopped at '+e.message.slice(0,100));process.exitCode=1}
finally{
 if(room)try{await host('reset',{},true);report('Disposable room reset.')}catch{report('Reset pending expiry.');process.exitCode=1}
 report('Requests: '+total+', errors: '+errors+', peak in flight: '+peak+'.')
}
