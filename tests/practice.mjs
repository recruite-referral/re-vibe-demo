import assert from 'node:assert/strict';
import {seedState,drawNext,createBingoCard,isBingo} from '../src/event-domain.ts';
import {practiceRound,practiceState,nextPracticeAction,nextTicket} from '../src/practice.ts';
for(let game=0;game<50;game++){
 let raw=seedState();
 raw.settings.phase='bingo';
 let seen=practiceState(raw);
 assert.equal(seen.drawn.length,0);
 assert.deepEqual(seen.marks['preview-guest'],[0]);
 const card=createBingoCard();
 for(let i=1;i<=75;i++){
   const action=nextPracticeAction(raw);
   if(action.cmd==='draw')raw=drawNext(raw);else raw.settings.current=action.patch.current;
   const display=practiceState(raw);
   assert.deepEqual(display.drawn.slice(0,-1),seen.drawn);
   assert.equal(display.drawn.length,i);
   assert.equal(new Set(display.drawn).size,i);
   assert.ok(display.drawn.every(n=>raw.drawn.includes(n)));
   if(isBingo(card,display.drawn))assert.ok(isBingo(card,raw.drawn));
   seen=display;
 }
 assert.equal(raw.settings.current,5);
 assert.deepEqual(seen.drawn.slice().sort((a,b)=>a-b),Array.from({length:75},(_,i)=>i+1));
}
const state=seedState(),base='https://example.test/demo/?screen=bingo&play=bingo';
const links=['a','b','c'];
for(let i=0;i<3;i++){
 const ticket=nextTicket(state,links,true,base);
 assert.equal(ticket.remaining,3-i);
 assert.equal(ticket.url,'https://example.test/demo/?ticket=demo-invite-0'+(i+1)+'&play=bingo#join='+links[i]);
 state.tickets[i+2].personId='phone-'+i;
}
assert.equal(nextTicket(state,links,true,base),null);
assert.throws(()=>practiceRound([1],0));
console.log('50 rounds of 75 balls, replay and QR rotation passed.');
import {toggleMark,readMarks} from '../src/card-marks.ts';
const card=createBingoCard(),n=card[0][0];
const saved=toggleMark(card,[n],[0],n);
assert.deepEqual(readMarks(card,[n,2],[0],saved),[0,n]);
assert.deepEqual(readMarks(card,[],[0],saved),[0]);
assert.deepEqual(readMarks(createBingoCard(),[n],[0],saved),[0]);
assert.deepEqual(toggleMark(card,[n],saved.marks,n).marks,[0]);
assert.deepEqual(toggleMark(card,[],[0],n).marks,[0]);
