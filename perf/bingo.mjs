// Only synthetic, short-lived rooms on our demo. No environment-provided URL, IDs or secrets.
import assert from 'node:assert/strict';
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
async function run(){
 const program=await api({},'program');
 const roster=new Map();
 program.lineup.forEach((t,i)=>t.dancers.forEach(([id])=>roster.set('cast-'+id,'team-'+(i+1))));
 report('Program: '+program.lineup.length+' teams, '+roster.size+' performers.');
 await host('open',{rev:0});
 if(!room||room.state.feedback.length||room.state.claims.length||room.state.tickets.some(t=>t.performerId&&t.personId))throw Error('expected empty room');
 const start=room.state.drawn.length;
 report('Fresh room: '+start+' balls, '+room.links.length+' guest tickets per performer.');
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
 if(capacity)throw Error('capacity mode pending');
}
try{await run()}catch(e){report('Stopped at '+e.message.slice(0,100));process.exitCode=1}
finally{
 if(room)try{await host('reset',{},true);report('Disposable room reset.')}catch{report('Reset pending expiry.');process.exitCode=1}
 report('Requests: '+total+', errors: '+errors+', peak in flight: '+peak+'.')
}
