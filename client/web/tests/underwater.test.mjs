import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import {refractedSun,keptOver,waterGlow} from '../src3d/underwater.js';

test('sunlight refracts steeper into the water, by Snell\'s law', () => {
  for(const elevation of [.25,.48,.84]){
    const sun=new T.Vector3(.6,elevation,-.5).normalize(),ray=refractedSun(sun);
    assert.ok(ray.y<0,'the ray goes down');
    const sinAir=Math.hypot(sun.x,sun.z),sinWater=Math.hypot(ray.x,ray.z);
    assert.ok(Math.abs(sinAir-1.333*sinWater)<1e-6,`n1 sin a = n2 sin b at elevation ${elevation}`);
    assert.ok(Math.sign(ray.x)===-Math.sign(sun.x),'it travels away from the sun');
  }
  // A grazing sun still enters no shallower than the critical angle (48.6 deg from vertical).
  const grazing=refractedSun(new T.Vector3(1,1e-6,0));
  assert.ok(Math.abs(Math.asin(Math.hypot(grazing.x,grazing.z))*180/Math.PI-48.6)<.1);
});

test('open water darkens with depth and is blue-green, and a twentieth of the green is left at 20 m', () => {
  const sun={x:3,y:3,z:2.6},sky={x:1,y:1.5,z:1.6},dim={x:.22,y:.05,z:.06},at=d=>waterGlow(d,sun,sky,dim);
  const lum=c=>c.r+c.g+c.b;
  assert.ok(lum(at(0))>lum(at(20))*1.8,'deep water is much darker');
  assert.ok(at(12).b>at(12).r&&at(12).g>at(12).r,'blue-green, never grey');
  const [red,green]=keptOver(20);
  assert.ok(Math.abs(green-.05)<.005,'20 m visibility, a real alpine lake (the human, 2026-11-22)');assert.ok(red<green/20,'red goes first');
});
