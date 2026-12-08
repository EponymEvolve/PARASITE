import {create,apply,bot,collide,cost,rounds,neighbors} from './engine.js';
import type {Frame,Plan} from './engine.js';
const get = (id: string) => document.getElementById(id)!;
const canvas = get('board') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const role = get('role') as HTMLSelectElement;
const gene = get('gene') as HTMLSelectElement;
const lock = get('lock') as HTMLButtonElement;
const reset = get('reset') as HTMLButtonElement;
const replay = get('replay') as HTMLButtonElement;
let match=create(), plan:Plan={}, orders:(Plan|undefined)[]=[];
let frames:Frame[]=[], frame:Frame|undefined, busy=false, action=0, cursor=-1, layout=0;
const colors=['#68f6dc','#ffbd70'];
const xy=(at:number)=>[300+(at%7-Math.floor(at/7))*42,56+(at%7+Math.floor(at/7))*47];
const sl=(a:number,b:number,color:string,width:number)=>{ctx.beginPath();ctx.moveTo(...xy(a));ctx.lineTo(...xy(b));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();};
function draw() {
  ctx.clearRect(0,0,600,680);
  const cells=frame?.cells??match.cells;
  for(let i=0;i<49;i++) {
    const [x,y]=xy(i);
    const site=match.sites.indexOf(i);
    const visible=site>=0 && match.revealed[site];
    ctx.beginPath();ctx.moveTo(x,y-46);ctx.lineTo(x+41,y);ctx.lineTo(x,y+46);ctx.lineTo(x-41,y);ctx.closePath();
    ctx.fillStyle=visible?'#284145':(i%2?'#12282f':'#152c32');ctx.fill();
    ctx.strokeStyle=[plan.focus,plan.target,plan.grow,cursor].includes(i)?'#baf8ed':'#214048';ctx.lineWidth=1.5;ctx.stroke();
    if(visible){ctx.fillStyle='#efe5ba';ctx.font='20px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(site===0?'◎':'✧',x+24,y+12);}
  }
  for(const c of cells) if(c.parent!==undefined){sl(c.at,c.parent,colors[c.side]+'36',12);sl(c.at,c.parent,colors[c.side],2);}
  if(plan.grow!==undefined&&plan.source!==undefined)sl(plan.source,plan.grow,'#baf8ed',4);
  if(plan.target!==undefined&&plan.focus!==undefined)sl(plan.focus,plan.target,'#baf8ed72',4);
  for(const c of cells) {
    const [x,y]=xy(c.at);
    const radius=c.at===0||c.at===48?22:14;
    const gradient=ctx.createRadialGradient(x-4,y-4,2,x,y,radius+8);
    gradient.addColorStop(0,colors[c.side]);gradient.addColorStop(.65,colors[c.side]+'60');gradient.addColorStop(1,colors[c.side]+'00');
    ctx.fillStyle=gradient;ctx.beginPath();ctx.arc(x,y,radius+8,0,Math.PI*2);ctx.fill();
    ctx.beginPath();
    if(c.side===0)ctx.arc(x,y,radius,0,Math.PI*2);
    else {ctx.moveTo(x,y-radius);ctx.lineTo(x+radius,y);ctx.lineTo(x,y+radius);ctx.lineTo(x-radius,y);ctx.closePath();}
    ctx.strokeStyle=colors[c.side];ctx.lineWidth=1.7;ctx.stroke();
    const marker=({propagation:'+',pulsation:'ϟ','défense':'□'} as Record<string,string>)[c.role??''];
    if(marker){ctx.fillStyle='#061618';ctx.font='bold 17px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(marker,x,y);}
    if(c.gene&&(c.side===0||c.known)){ctx.fillStyle='#fff';ctx.fillRect(x-2,y+radius+2,4,4);}
  }
  for(const flow of frame?.flows??[])for(let i=1;i<flow.length;i++){sl(flow[i-1],flow[i],'#fff4bf54',14);sl(flow[i-1],flow[i],'#fff4bf',4);}
}
function render(message?:string) {
  draw();
  const hp=frame?.hp??match.hp;
  get('cyan').textContent='CYAN  '+hp[0]+'/3  ·  '+match.energy[0]+' pts';
  get('amber').textContent='AMBRE  '+hp[1]+'/3';
  get('phase').textContent=busy?'COLLISION':match.result?'PARTIE TERMINÉE':match.turn<3?'CONSTRUCTION '+(match.turn+1)+'/3':'ADAPTATION '+(match.turn-2)+'/2';
  const selected=match.cells.find(c=>c.at===plan.focus);
  get('selection').textContent=selected?.side===1 ? (selected.known?'Réflexe adverse · '+(selected.gene??'aucun'):'Branche ambre sélectionnée') : (plan.focus===undefined?'Aucune branche sélectionnée':'Branche '+(plan.focus+1)+(plan.target===undefined?'':' → case '+(plan.target+1)))+' · '+cost(plan)+' pt';
  if(message!==undefined)get('event').textContent=message;
  role.value=plan.role??'';gene.value=plan.gene??'';
  lock.disabled=busy||!!match.result||cost(plan)>match.energy[0];
  role.disabled=gene.disabled=reset.disabled=busy||!!match.result;
  replay.disabled=busy||frames.length===0;
}
function choose(at:number) {
  if(busy||match.result)return;
  const cell=match.cells.find(c=>c.at===at);
  if(cell) {
    if(cell.side===0){plan={focus:at};render('Touche une case voisine pour pousser, ou équipe cette cellule.');}
    else {plan={focus:at};render(cell.known?'Réflexe adverse · '+(cell.gene??'aucun'):'Choisis Inspection pour révéler le réflexe.');}
  } else if(plan.focus!==undefined && neighbors(plan.focus).includes(at)) {
    if(plan.grow!==undefined || rounds.includes(match.turn+1) && match.energy[0]===0)plan.target=at;
    else if(match.cells.some(c=>c.at===plan.focus&&c.side===0))plan={...plan,source:plan.focus,grow:at,focus:at};
    render('Prépare tes choix puis verrouille.');
  }
}
canvas.addEventListener('pointerup',e=>{
  const rect=canvas.getBoundingClientRect();
  const x=(e.clientX-rect.left)*600/rect.width,y=(e.clientY-rect.top)*680/rect.height;
  for(let at=0;at<49;at++){const [cx,cy]=xy(at);if(Math.abs(x-cx)/42+Math.abs(y-cy)/47<=1){cursor=-1;choose(at);break;}}
});
canvas.addEventListener('keydown',e=>{
  const step=({ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7} as Record<string,number>)[e.key];
  if(step!==undefined){e.preventDefault();cursor=cursor<0?0:Math.min(48,Math.max(0,cursor+step));draw();}
  if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(Math.max(0,cursor));}
});
role.onchange=()=>{
  const existing=match.cells.find(c=>c.at===plan.focus);
  if(plan.focus===undefined||((existing?.side===1)!==(role.value==='inspection')&&!!role.value)){render('Sélectionne la branche appropriée.');return;}
  plan.role=role.value||undefined;render();
};
gene.onchange=()=>{
  if(plan.focus===undefined||match.cells.some(c=>c.at===plan.focus&&c.side===1)){render('Sélectionne une branche cyan.');return;}
  plan.gene=gene.value||undefined;render();
};
async function animate() {
  const id=++action;busy=true;
  for(const next of frames) {
    if(id!==action)return;
    frame=next;render(frame.text);
    await new Promise(resolve=>setTimeout(resolve,950));
  }
  if(id!==action)return;
  busy=false;frame=undefined;
  render(match.result??'Adapte ton organisme avant la prochaine collision.');
}
lock.onclick=()=>{
  const enemy=bot(match);
  const accepted=apply(match,[plan,enemy]);
  accepted.forEach((p,i)=>{if(p.target!==undefined)orders[i]=p;});
  plan={};
  if(rounds.includes(match.turn)){frames=collide(match,accepted,orders);orders=[];void animate();}
  else render('Croissance verrouillée. Observe la nouvelle forme ambre.');
};
reset.onclick=()=>{plan={};render('Sélectionne une branche cyan.');};
replay.onclick=()=>void animate();
get('restart').onclick=()=>{
  action++;busy=false;frame=undefined;frames=[];orders=[];cursor=-1;plan={};match=create(++layout%3);
  render('Sélectionne une branche cyan pour commencer.');
};
get('demo').onclick=()=>{
  action++;frame=undefined;cursor=-1;plan={};orders=[];match=create();
  match.cells.push({at:16,side:0,parent:8},{at:17,side:0,parent:16,gene:'ancrage',role:'pulsation'});
  match.cells.push({at:32,side:1,parent:40},{at:25,side:1,parent:32,gene:'parasite'});
  match.revealed=[true,true];match.turn=3;
  frames=collide(match,[{focus:17,target:24},{focus:25,target:24}]);
  void animate();
};
render('Sélectionne une branche cyan pour commencer.');
