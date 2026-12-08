import {test} from 'node:test';
import assert from 'node:assert/strict';
import {create,apply,bot,collide} from '../src/engine.ts';
test('une construction concurrente rembourse la pose et ses améliorations',()=>{
  const m=create();
  m.cells.push({at:16,side:0,parent:8},{at:18,side:1,parent:40});
  apply(m,[{source:16,grow:17,focus:17,role:'pulsation'},{source:18,grow:17,focus:17,gene:'ancrage'}]);
  assert.deepEqual(m.energy,[7,7]);
  assert.equal(m.cells.some(c=>c.at===17),false);
});
test('un ancrage prend le puits disputé et se révèle',()=>{
  const m=create();
  m.cells.push({at:17,side:0,parent:8,gene:'ancrage'},{at:25,side:1,parent:40});
  const orders=[{focus:17,target:24},{focus:25,target:24}];
  const frames=collide(m,orders);
  assert.equal(frames[0].cells.find(c=>c.at===24).side,0);
  assert.equal(m.cells.find(c=>c.at===17).known,true);
  assert.equal(m.cells.some(c=>c.at===24),false);
});
test('une pulsation adverse captée par un parasite ne blesse pas le noyau',()=>{
  const m=create();
  m.cells.push({at:17,side:0,parent:8,role:'pulsation'},{at:18,side:1,parent:40,gene:'parasite'});
  const frames=collide(m,[{},{}]);
  assert.match(frames[1].text,/Parasite/);
  assert.equal(m.hp[1],3);
  assert.equal(m.cells.find(c=>c.at===18).known,true);
});
test('cinq tours avec le bot aboutissent à un résultat',()=>{
  for(let layout=0;layout<3;layout++){
    const m=create(layout);
    for(let i=1;i<=5&&!m.result;i++){
      const plans=apply(m,[{},bot(m)]);
      if(i>=3)collide(m,plans);
    }
    assert.ok(m.result);
    assert.ok(m.energy.every(x=>x>=0));
  }
});
