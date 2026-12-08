export type Side = 0 | 1;
export type Cell = { at: number; side: Side; parent?: number; role?: string; gene?: string; known?: boolean; temporary?: boolean };
export type Plan = { grow?: number; source?: number; focus?: number; target?: number; role?: string; gene?: string };
export type Match = { cells: Cell[]; energy: number[]; hp: number[]; sites: number[]; revealed: boolean[]; turn: number; result?: string };
export const neighbors = (at: number) => [at % 7 ? at - 1 : -1, at % 7 < 6 ? at + 1 : -1, at > 6 ? at - 7 : -1, at < 42 ? at + 7 : -1].filter(n => n >= 0);
const distance = (a: number, b: number) => Math.abs(a % 7 - b % 7) + Math.abs(Math.floor(a / 7) - Math.floor(b / 7));
const cores = [0, 48];
export const rounds = [3, 4, 5];
export function create(layout = 0): Match {
  return { cells: [{at:0,side:0},{at:1,side:0,parent:0},{at:7,side:0,parent:0},{at:8,side:0,parent:7},{at:48,side:1},{at:47,side:1,parent:48},{at:41,side:1,parent:48},{at:40,side:1,parent:41}], energy:[7,7], hp:[3,3], sites:[[24,18],[18,30],[12,36]][layout % 3], revealed:[false,false], turn:0 };
}
export const cost = (p: Plan) => Number(p.grow !== undefined) + Number(!!p.role) + Number(!!p.gene);
export function frontier(m: Match, side: Side) {
  return m.cells.filter(c => c.side === side).flatMap(c => neighbors(c.at).filter(n => !m.cells.some(o => o.at === n)).map(n => ({source:c.at, at:n})));
}
export function bot(m: Match): Plan {
  const options = frontier(m, 1);
  const known = m.sites.filter((_, i) => m.revealed[i]);
  const goal = known[0] ?? 24;
  const score = (at: number) => Math.min(...m.cells.filter(c => c.side === 0).map(c => distance(c.at, at))) * 0.6 + distance(at, goal);
  options.sort((a,b) => score(a.at)-score(b.at) || (m.turn % 2 ? a.at-b.at : b.at-a.at));
  const next = options[0];
  const tip = next?.at ?? m.cells.filter(c=>c.side===1).sort((a,b)=>score(a.at)-score(b.at))[0].at;
  const target = neighbors(tip).filter(n => !m.cells.some(c => c.at === n) && n !== next?.source).sort((a,b)=>score(a)-score(b))[0];
  const grow = m.energy[1] > 0 && !!next;
  const focus = grow ? tip : (next?.source ?? tip);
  return {grow:grow ? tip:undefined, source:next?.source, focus, target:focus===tip ? target:undefined, role:m.energy[1] > Number(grow) ? (m.turn < 2 ? 'propagation':'pulsation'):undefined, gene:m.turn >= 3 && m.energy[1] > Number(grow)+1 ? 'ancrage':undefined};
}
function reveal(m: Match) {
  m.sites.forEach((site,i) => { if (m.cells.some(c=>distance(c.at,site)<=1)) m.revealed[i]=true; });
}
export function apply(m: Match, plans: Plan[]) {
  const accepted = plans.map((p,i) => {
    if (cost(p)>m.energy[i]) return {};
    if (p.grow !== undefined && !frontier(m,i as Side).some(c=>c.at===p.grow && c.source===p.source)) return {};
    return {...p};
  });
  const clash = accepted[0].grow !== undefined && accepted[0].grow === accepted[1].grow;
  accepted.forEach((p,i) => {
    if (clash) {
      if (p.focus===p.grow) {p.focus=undefined;p.role=undefined;p.gene=undefined;p.target=undefined;}
      p.grow=undefined;
    }
    if (p.grow!==undefined) m.cells.push({at:p.grow,side:i as Side,parent:p.source});
  });
  accepted.forEach((p,i) => {
    const cell = m.cells.find(c=>c.at===p.focus);
    if (p.role==='inspection' && cell && cell.side!==i) cell.known=true;
    if (cell?.side===i) {
      if (p.role && p.role!=='inspection') cell.role=p.role;
      if (p.gene) {cell.gene=p.gene;cell.known=false;}
    }
    m.energy[i]-=cost(p);
  });
  m.turn++;
  reveal(m);
  return accepted;
}
function path(cells: Cell[], start: Cell) {
  const result = [start];
  let cell = start;
  while (cell.parent !== undefined) {
    const parent = cells.find(c=>c.side===cell.side && c.at===cell.parent);
    if (!parent || result.includes(parent)) return [];
    result.push(parent);
    cell=parent;
  }
  return cell.at===cores[cell.side] ? result : [];
}
export type Frame = { cells: Cell[]; hp:number[]; text:string; flows:number[][] };
export function collide(m: Match, plans: Plan[], orders: (Plan|undefined)[] = plans): Frame[] {
  const cells = structuredClone(m.cells);
  const hp = [...m.hp];
  const frames: Frame[] = [];
  const save = (text:string,flows:number[][]=[]) => frames.push({cells:structuredClone(cells),hp:[...hp],text,flows});
  const sites = m.sites;
  const fed = (side: Side, index: number) => cells.some(c=>c.side===side && c.at===sites[index] && path(cells,c).length);
  const anchors = plans.map((_,side)=>cells.find(c=>c.at===orders[side]?.focus && c.side===side));
  const targets = plans.map((_,side)=>orders[side]?.target);
  const canGrow = anchors.map((c,i)=>!!c && targets[i]!==undefined && neighbors(c.at).includes(targets[i]) && !cells.some(o=>o.at===targets[i]));
  const push = anchors.map((c,i)=>1+Number(c?.role==='propagation')+Number(fed(i as Side,0)));
  const contested = canGrow.every(Boolean) && targets[0]===targets[1];
  if (contested) anchors.forEach((c,i)=>{if(c?.gene==='ancrage'){push[i]++;c.known=true;}});
  const grafts: number[][] = [];
  anchors.forEach((c,i)=>{
    if (!c || !canGrow[i] || (contested && push[i]<=push[1-i])) return;
    cells.push({at:targets[i]!,side:c.side,parent:c.at,temporary:true});
    grafts.push([c.at,targets[i]!]);
  });
  save(contested ? (push[0]===push[1] ? 'Prise du centre · égalité' : 'Case disputée · ' +(push[0]>push[1]?'Cyan':'Ambre')+' avance') : 'Les branches entrent en contact',grafts);
  const spent = new Set<number>();
  const shields = new Set<number>();
  const amplified = new Set<Side>();
  const charged = new Set<number>();
  for (let beat=0;beat<2;beat++) {
    const damage=[0,0];
    const cuts=new Set<number>();
    const flows:number[][]=[];
    const reactions:string[]=[];
    const weapons=cells.filter(c=>(c.role==='pulsation'||charged.has(c.at))&&!spent.has(c.at)&&path(cells,c).length);
    for(const gun of weapons) {
      const ours=cells.filter(c=>path(cells,c).some(link=>link.at===gun.at));
      let contact: Cell|undefined;
      let launch: Cell|undefined;
      for(const tip of ours) {
        const enemy=cells.find(c=>c.side!==gun.side && neighbors(tip.at).includes(c.at) && path(cells,c).length);
        if(enemy){contact=enemy;launch=tip;break;}
      }
      if(!contact && gun.gene==='dérivation') {
        contact=cells.find(c=>c.side!==gun.side && path(cells,c).length && cells.some(ally=>ally.side===gun.side && path(cells,ally).length && neighbors(ally.at).includes(c.at)));
        if(contact){launch=cells.find(ally=>ally.side===gun.side && path(cells,ally).length && neighbors(ally.at).includes(contact!.at));gun.known=true;reactions.push('Dérivation');}
      }
      if(!contact || !launch) continue;
      const route=path(cells,contact);
      const supply=path(cells,launch);
      let force=1;
      if(fed(gun.side,1) && supply.some(c=>c.at===sites[1]) && !amplified.has(gun.side)){force++;amplified.add(gun.side);}
      spent.add(gun.at);
      flows.push([...supply.reverse().map(c=>c.at),...route.map(c=>c.at)]);
      for(const node of route) {
        if(node.role==='défense' && !shields.has(node.at)){
          shields.add(node.at);force--;reactions.push('Défense');
          if(node.parent!==undefined) cuts.add(node.at);
        }
        if(force<=0) break;
        if(node.gene==='parasite' && !charged.has(node.at)){
          node.known=true;charged.add(node.at);force--;reactions.push('Parasite · flux capté');
        }
        if(force<=0) break;
      }
      damage[contact.side]+=Math.max(0,force);
    }
    for(const node of cells) if(cuts.has(node.at)) node.parent=undefined;
    hp.forEach((h,i)=>hp[i]=Math.max(0,h-damage[i]));
    save(reactions.join('  /  ') || (flows.length ? 'Pulsations en chaîne' : 'Les réseaux se stabilisent'),flows);
    if(hp.includes(0)) break;
  }
  m.hp=hp;
  cells.forEach(c=>{if(c.known){const original=m.cells.find(o=>o.at===c.at);if(original) original.known=true;}});
  if(hp.includes(0)||m.turn===5){m.result=hp[0]===hp[1]?'Égalité':hp[0]>hp[1]?'Cyan gagne':'Ambre gagne';}
  else m.energy=m.energy.map(e=>e+2);
  return frames;
}
