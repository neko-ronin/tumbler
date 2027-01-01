// What the page's own colours and motion promise. Run: node --test client/web/tests/page-style.test.mjs
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';

const read=f=>readFileSync(new URL(f,import.meta.url),'utf8'),css=read('../scene.html');
const light=hex=>{const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b;};
const contrast=(a,b)=>{const [x,y]=[light(a),light(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05);};
/** The last colour a rule gives its text. */
const colour=rule=>{const at=css.indexOf(rule);assert.ok(at>=0,rule);const found=css.slice(at,css.indexOf('}',at)).match(/[ ;{]color: ?(#[0-9a-f]{6})/);assert.ok(found,rule);return found[1];};
const ink=name=>css.match(new RegExp(`\\.player-ui \\{[^}]*--${name}:(#[0-9a-f]{6})`))[1];

test('small text on paper reads at 4.5 to 1 or better',()=>{
  const journal='#efe7d5',paper=ink('paper');
  for(const rule of ['.journal-meta {','.journal-subtitle {','#loading-percent {','.journal-footnote {'])assert.ok(contrast(colour(rule),journal)>=4.5,`${rule} ${contrast(colour(rule),journal).toFixed(2)}`);
  for(const name of ['ink','ink-soft','water','trail'])assert.ok(contrast(ink(name),paper)>=4.5,`${name} ${contrast(ink(name),paper).toFixed(2)}`);
  assert.ok(contrast(colour('    button {'),paper)>=4.5);
});

test('motion is asked for in one place, so the setting has all of it',()=>{
  const dir=new URL('../src3d/',import.meta.url);
  assert.deepEqual(readdirSync(dir).filter(f=>f.endsWith('.js')&&readFileSync(new URL(f,dir),'utf8').includes('prefers-reduced-motion')),[],'only the player turns it on');
  // Only the loading page, which is up before the setting is read, asks the system itself.
  for(const line of css.split('\n').filter(l=>l.includes('prefers-reduced-motion')))assert.match(line,/#loading-progress|journal-valley/);
  for(const block of ['points-pop','arrival.shown','perch-launch','trail-map','organoid-tip'])assert.ok(css.includes(`:root[data-motion="reduced"] .${block}`)||css.includes(`:root[data-motion="reduced"] :is(.${block}`),block);
});
