import test from 'node:test';
import assert from 'node:assert/strict';
import {SONGS,length} from '../src3d/festival-sound.js';

test('every carol fills its bars: one chord a bar, notes in a singable range',()=>{
  for(const [name,song] of Object.entries(SONGS)){
    const beats=song.notes.reduce((s,[,b])=>s+b,0)-(song.pickup??0);
    assert.equal(Math.ceil(beats/song.bar),song.chords.length,`${name}: ${beats} beats in ${song.bar}s, ${song.chords.length} chords`);
    for(const [m,b] of song.notes){assert.ok(m>=55&&m<=79,`${name} note ${m}`);assert.ok(b>0);}
    assert.ok(length(song)>10&&length(song)<60,`${name} lasts ${length(song)} s`);
  }
});

test('party moments: every kind plays, only to cats that are there, soon, and in a cat\'s range',async()=>{
  const {PARTY,planParty}=await import('../src3d/festival-sound.js');
  for(const kind of PARTY)for(const n of [1,2,4,9]){
    const plan=planParty(kind,n);assert.ok(plan.length>0,`${kind} with ${n}`);
    for(const s of plan){
      assert.ok(Number.isInteger(s.who)&&s.who>=0&&s.who<n,`${kind}: who ${s.who} of ${n}`);
      assert.ok(s.delay_s>=0&&s.delay_s<8,`${kind}: delay ${s.delay_s}`);
      if(s.voice){assert.ok(s.voice.rate>.5&&s.voice.rate<2.2,`${kind}: rate ${s.voice.rate}`);assert.ok(s.voice.gain<=.5);}
      else if(s.move){assert.ok(['hop','cheer','sway'].includes(s.move),s.move);assert.ok(s.dur_s>.2&&s.dur_s<6,`${kind}: ${s.move} lasts ${s.dur_s}`);}
      else assert.equal(s.clink,true);
    }
    for(let i=1;i<plan.length;i++)assert.ok(plan[i].delay_s>=plan[i-1].delay_s);
    assert.ok(plan.some(s=>s.move),`${kind}: the cats move too`);
  }
});
