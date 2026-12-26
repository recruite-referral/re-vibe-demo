import type {EventState} from './event-domain.ts';

// Temporary copy. Match stage names rather than the provisional running order.
export const standIns:Record<string,string>={
  'Badass':'3人の目線が合う一瞬、見つけてみて。ラストは一緒に声出してね！',
  'ざふぁんくnumber':'座ったままでも肩が揺れたら、もう仲間。今日は一緒に揺れましょう！',
  'はーるよこい':'ひと足早く、ここに春を連れてきました。ぽかぽかして帰ってね。',
  'Monster × Shuffle':'足元に注目！ でも、顔も見てほしい。何回でも見たくなるステージを届けます。',
  '精龍-ホワイト.ドラゴン':'会場のいちばん後ろまで、私たちの気合いを飛ばします。受け取って！',
  'Kotone friends':'みんなで踊るのが大好き。この楽しさ、客席まで伝わっていますように！',
  'D☆poppers':'音がピタッと止まる瞬間、瞬き厳禁です。推しの一発を教えてください！',
  'サークルPサンクス':'今日ここで会えたみんなに、ありがとうの気持ちを込めて踊ります。',
  'JuRiNa+Kotone number':'ふたつの色が混ざるとどうなる？ 私たちの答えをステージで見てね。',
  'HARUnumber':'今日だけの空気を一緒につくりたい。手拍子、待ってます！',
  'SENAナンバー':'一人ひとりの表情にも注目してね。あなたの好きな瞬間が見つかりますように。',
  'Jump Up Vegetables! EX':'本日の元気、ここで補給していってください。跳べる人は一緒にジャンプ！',
  'KYOMA number':'大きく動くところも、静かな一拍も。音のすき間まで楽しんでください。',
  'スペシャルマカロン':'甘いだけじゃ終わりません。最後のひと口までお楽しみに！',
  '足の裏の皮で餃子作る':'名前で笑った人、正直に手を挙げて。踊りのほうも覚えて帰ってね！',
  'ambulance':'サイレンの代わりにみんなの歓声、聞かせてください！',
  'ラフ上等':'肩の力を抜いて、好きなようにノっていこう。みんなの笑顔が見たいです！',
};
export function teamLine(name:string){
  return Object.hasOwn(standIns,name.trim()) ? standIns[name.trim()] : '今日ここで一緒に過ごせてうれしいです。思いっきり楽しんでね！';
}
export function chooseRecipient(current:string,pinned:string|null,draft:string){
  return pinned && draft.trim() ? pinned : current;
}
export const drawLabel=(n:number)=>'BINGO'[Math.floor((n-1)/15)]??'';
export const roundWindow=(drawn:number[])=>drawn.slice(-6,-1).reverse();
const lines=Array.from({length:12},(_,k)=>Array.from({length:5},(_,i)=>
  k<5?[k,i]:k<10?[i,k-5]:[i,k===10?i:4-i]));
export function countMissing(card:number[][],drawn:Set<number>){
  return Math.min(...lines.map(line=>line.reduce((left,[r,c])=>{
    const n=card[r][c];
    return left+(n===0||drawn.has(n)?0:1);
  },0)));
}
// Count issued cards only. The preview guest and unused performer records are not participants.
export function stageStats(state:EventState){
  const ids=new Set(state.tickets.map(t=>t.personId));
  ids.add(state.activePerformer);
  const drawn=new Set(state.drawn);
  let players=0,reach=0,bingo=0;
  for(const id of ids){
    if(!id||id==='preview-guest'||!state.cards[id])continue;
    players++;
    const missing=countMissing(state.cards[id],drawn);
    if(missing===1)reach++;
    if(missing===0)bingo++;
  }
  return {players,reach,bingo,confirmed:state.claims.filter(c=>c.status==='confirmed').length};
}
