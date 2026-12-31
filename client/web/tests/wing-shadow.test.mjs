import test from 'node:test';import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import {toonMaterial,style} from '../src3d/style.js';
import {applyCanopyLighting} from '../src3d/canopy-light.js';
const compile=material=>{const shader={uniforms:{},vertexShader:T.ShaderLib.toon.vertexShader,fragmentShader:T.ShaderLib.toon.fragmentShader};material.onBeforeCompile(shader);return shader.fragmentShader;};
test('the wing reads its own shadow off the cloth, and nothing else does',()=>{
 const wing=compile(applyCanopyLighting(toonMaterial({}))),plain=compile(toonMaterial({}));
 assert.match(wing,/float sunlight=wingSunLight\(vPlace,inverseTransformDirection\(normal,viewMatrix\)\)\*/);
 assert.ok(wing.indexOf('float actorSunLight(')<wing.indexOf('float wingSunLight(')&&wing.indexOf('float wingSunLight(')<wing.indexOf('void main() {'),'declared before use');
 assert.match(plain,/float sunlight=actorSunLight\(vPlace\)\*/);assert.doesNotMatch(plain,/wingSunLight/);
});
