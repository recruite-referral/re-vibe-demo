// A dab is a personal annotation, never proof that a number was drawn.
export type Notes={card:string;order:string;marks:number[]};
export function readMarks(card:number[][],drawn:number[],server:number[],saved?:Notes){
 const order=drawn.join(',')+',';
 const match=saved&&saved.card===card.flat().join(',')&&order.startsWith(saved.order)&&Array.isArray(saved.marks);
 const allowed=new Set(drawn);
 return [0,...new Set((match?saved.marks:server).filter(n=>n>0&&allowed.has(n)))];
}
export function toggleMark(card:number[][],drawn:number[],marks:number[],n:number):Notes{
 const updated=new Set(marks);
 if(n&&card.flat().includes(n)&&drawn.includes(n)){
   if(updated.has(n))updated.delete(n);else updated.add(n);
 }
 return {card:card.flat().join(','),order:drawn.join(',')+',',marks:[...updated]};
}
