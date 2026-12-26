import {lineup} from './lineup.ts';
export type Role = 'guest' | 'performer' | 'reception' | 'admin';
export type Phase = 'before' | 'live' | 'break' | 'bingo' | 'after';
export interface Person { id: string; name: string; nickname: string; teamIds: string[]; }
export interface Team { id: string; name: string; title: string; intro: string; members: string[]; image: string; music: string; cue: string; lighting: string; messages: string[]; }
export interface Ticket { id: string; token: string; performerId: string; personId?: string; checkedAt?: string; }
export interface Feedback { id: string; teamId: string; personId: string; nickname: string; text: string; at: string; }
export interface Survey { personId: string; rating: number; good: string[]; suggestion: string; at: string; }
export interface Claim { personId: string; nickname: string; draw: number; status: 'pending' | 'confirmed'; }
export interface EventState {
  activePerformer?:string;
  version: 1; people: Person[]; tickets: Ticket[]; teams: Team[]; feedback: Feedback[]; surveys: Survey[];
  settings: { phase: Phase; current: number; feedbackOpen: boolean; surveyOpen: boolean; albumVisible: boolean; };
  drawn: number[]; cards: Record<string, number[][]>; marks: Record<string, number[]>; claims: Claim[];
  credentials: Record<string, { salt: string; hash: string; personId: string }>;
  applause: Record<string, string[]>;
  applauseTotals?: Record<string, number>;
}
export const GUEST_ID = 'preview-guest';
export const PERFORMER_ID = 'cast-1';
export const CARD = [[1,16,31,46,61],[8,21,34,50,66],[11,24,0,55,70],[14,29,43,58,74],[6,18,40,52,63]];


function randomIndex(length: number): number {
  const limit = Math.floor(0x100000000 / length) * length;
  const bytes = new Uint32Array(1);
  do { crypto.getRandomValues(bytes); } while (bytes[0] >= limit);
  return bytes[0] % length;
}
export function createBingoCard(existing: number[][][] = []): number[][] {
  const occupied = new Set(existing.map(card => JSON.stringify(card)));
  for (let attempt = 0; attempt < 100; attempt++) {
    const card = Array.from({length: 5}, () => Array<number>(5).fill(0));
    for (let column = 0; column < 5; column++) {
      const pool = Array.from({length: 15}, (_, index) => column * 15 + index + 1);
      for (let row = 0; row < 5; row++) {
        if (row === 2 && column === 2) continue;
        card[row][column] = pool.splice(randomIndex(pool.length), 1)[0];
      }
    }
    if (!occupied.has(JSON.stringify(card))) return card;
  }
  throw new Error('カードを作成できませんでした。もう一度お試しください。');
}
export function findTicket(state: EventState, input: string): Ticket {
  const query = input.trim().replace(/^revibe-demo:/, '');
  if (!query) throw new Error('チケット番号かお名前を入力してください。');
  const direct = state.tickets.find(ticket => ticket.id.toLowerCase() === query.toLowerCase() || ticket.token === query);
  if (direct) return direct;
  const normalizeName = (value: string) => value.normalize('NFKC').replace(/\s/g, '');
  const matches = state.tickets.filter(ticket => {
    const person = state.people.find(person => person.id === ticket.personId);
    return person && normalizeName(person.name) === normalizeName(query);
  });
  if (matches.length > 1) throw new Error('同じお名前の方が複数います。チケット番号で検索してください。');
  if (!matches.length) throw new Error('該当するチケットがありません。');
  return matches[0];
}

export function castTickets(index:number):Ticket[]{
 const key='cast-'+index;
 const number=String(index).padStart(3,'0');
 return [
  {id:'P-'+number,token:'demo-performer-'+number,performerId:'',personId:key},
  ...[1,2,3].map(n=>({id:'G-'+String((index-1)*3+n).padStart(3,'0'),token:'demo-invite-'+(index===1?'':number+'-')+'0'+n,performerId:key}))
 ];
}
export function seedState(): EventState {
  const players=new Map<number,Person>();
  const teams: Team[] = lineup.map(({name,dancers},i)=>{
    const tid='team-'+(i+1);
    for(const [index,nickname] of dancers){
      const p:Person=players.get(index)??{id:'cast-'+index,name:nickname,nickname,teamIds:[]};
      p.teamIds.push(tid);
      players.set(index,p);
    }
    return {id:tid,name,title:dancers.length+'人のショーケース',intro:'',members:dancers.map(([,nick])=>nick),
      image:i%3===2?'/media/finale.webp':'/media/live-stage.webp',music:'',cue:'',lighting:'',
      messages:['この瞬間を楽しもう！','ステージに大きな拍手！']};
  });
  return { version:1,activePerformer:PERFORMER_ID,
    people:[{id:GUEST_ID,name:'来場者',nickname:'来場者',teamIds:[]},...players.values()],
    tickets:[{id:'D-001',token:'demo-viewer',performerId:'',personId:GUEST_ID},...castTickets(1)],
    teams,feedback:[],surveys:[],settings:{phase:'live',current:0,feedbackOpen:true,surveyOpen:true,albumVisible:true},drawn:[6,18,34,50,63],cards:{[GUEST_ID]:CARD,[PERFORMER_ID]:[[4,17,32,47,62],[9,22,36,51,67],[12,25,0,56,71],[15,30,44,59,75],[7,19,41,53,64]]},marks:{[GUEST_ID]:[0,6,18,34,50,63],[PERFORMER_ID]:[0]},claims:[],credentials:{},applause:{} };
}
export function personFor(state: EventState,id: string): Person { const p=state.people.find(p=>p.id===id);if(!p)throw new Error('参加者が見つかりません。');return p; }
export function ticketsFor(state: EventState,id: string) { return state.tickets.filter(t=>t.performerId===id); }
export function ticketStatus(ticket: Ticket) { return ticket.checkedAt?'入場済み':ticket.personId?'受取済み':'配布前'; }
export function checkIn(state: EventState,id: string,now=new Date().toISOString()): {state:EventState;duplicate:boolean} {
  const ticket=state.tickets.find(t=>t.id===id||t.token===id);
  if(!ticket)throw new Error('チケットが見つかりません。');if(!ticket.personId)throw new Error('まだ受取登録が完了していません。');
  if(ticket.checkedAt)return {state,duplicate:true};
  return {state:{...state,tickets:state.tickets.map(t=>t.id===ticket.id?{...t,checkedAt:now}:t)},duplicate:false};
}
export function claimTicket(state: EventState,token:string,person:Person,credential:{salt:string;hash:string}):EventState {
  const ticket=state.tickets.find(t=>t.token===token);
  if(!ticket)throw new Error('チケットが見つかりません。');if(ticket.personId)throw new Error('このチケットはすでに受け取り済みです。ログインしてください。');
  if(!person.name.trim()||!person.nickname.trim())throw new Error('お名前とニックネームを入力してください。');
  if(state.people.some(existing=>existing.id===person.id))throw new Error('参加者IDが重複しています。もう一度お試しください。');
  return {...state,people:[...state.people,person],tickets:state.tickets.map(t=>t.token===token?{...t,personId:person.id}:t),credentials:{...state.credentials,[token]:{...credential,personId:person.id}},cards:{...state.cards,[person.id]:createBingoCard(Object.values(state.cards))},marks:{...state.marks,[person.id]:[0]}};
}
export function addFeedback(state:EventState,person:Person,teamId:string,text:string):EventState {
  if(!state.settings.feedbackOpen)throw new Error('チームへの感想受付は終了しました。');
  if(!state.teams.some(t=>t.id===teamId))throw new Error('対象の作品が見つかりません。');
  if(!text.trim())throw new Error('感想を入力してください。');if(text.length>2000)throw new Error('感想は2,000文字以内でお願いします。');
  return {...state,feedback:[...state.feedback,{id:crypto.randomUUID(),teamId,personId:person.id,nickname:person.nickname,text:text.trim(),at:new Date().toISOString()}]};
}
export function visibleFeedback(state:EventState,person:Person,role:Role,teamId:string) {
  if(role!=='admin'&&!(role==='performer'&&person.teamIds.includes(teamId)))return [];
  return state.feedback.filter(f=>f.teamId===teamId);
}
export function saveSurvey(state:EventState,survey:Survey):EventState {
  if(!state.settings.surveyOpen)throw new Error('アンケートの受付は終了しました。');
  if(!Number.isInteger(survey.rating)||survey.rating<1||survey.rating>5)throw new Error('イベント全体の満足度を選んでください。');
  return {...state,surveys:[...state.surveys.filter(s=>s.personId!==survey.personId),survey]};
}
export function isBingo(card:number[][],drawn:number[]):boolean {
  const hit=(r:number,c:number)=>card[r][c]===0||drawn.includes(card[r][c]);
  for(let i=0;i<5;i++)if([0,1,2,3,4].every(j=>hit(i,j))||[0,1,2,3,4].every(j=>hit(j,i)))return true;
  return [0,1,2,3,4].every(i=>hit(i,i))||[0,1,2,3,4].every(i=>hit(i,4-i));
}
export function bingoClaim(state:EventState,person:Person):EventState {
  if(state.settings.phase!=='bingo')throw new Error('ビンゴはまだ始まっていません。');
  if(!state.cards[person.id])throw new Error('ビンゴカードが見つかりません。');
  if(!isBingo(state.cards[person.id],state.drawn))throw new Error('まだビンゴになっていません。');
  if(state.claims.some(c=>c.personId===person.id))return state;
  return {...state,claims:[...state.claims,{personId:person.id,nickname:person.nickname,draw:state.drawn.length,status:'pending'}]};
}
export function drawNext(state:EventState):EventState {
  if(state.settings.phase!=='bingo')throw new Error('ビンゴの進行中に抽選してください。');
  const remaining=Array.from({length:75},(_,i)=>i+1).filter(n=>!state.drawn.includes(n));if(!remaining.length)return state;
  return {...state,drawn:[...state.drawn,remaining[randomIndex(remaining.length)]]};
}
export function confirmWinner(state:EventState,id:string):EventState {
  const claim=state.claims.find(claim=>claim.personId===id);
  if(!claim)throw new Error('ビンゴの申告が見つかりません。');
  if(claim.status==='confirmed')return state;
  if(state.claims.filter(c=>c.status==='confirmed').length>=4)throw new Error('当選者は4名までです。同着の場合は抽選で調整してください。');
  return {...state,claims:state.claims.map(c=>c.personId===id?{...c,status:'confirmed'}:c)};
}
