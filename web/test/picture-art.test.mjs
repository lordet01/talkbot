import assert from 'node:assert/strict';
import test from 'node:test';
import {pictureArt} from '../public/picture-art.js';
import {pictureWords} from '../public/worksheet.js';

test('every workbook word maps to its own standalone sticker at any scale',()=>{
 const drawings=pictureWords.map(({word})=>pictureArt(word));
 assert.equal(new Set(drawings).size,pictureWords.length);
 for(const svg of drawings){
  assert.match(svg,/^<svg .*viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true".*<\/svg>$/);
  assert.doesNotMatch(svg,/<(?:text|image|use|script|foreignObject)|\b(?:id|href|style)=|url\(|NaN|undefined/i);
 }
});
test('card lookup never embeds unknown words or inherited object keys',()=>{
 for(const word of [null,undefined,'','<a>',{},'constructor','toString','__proto__']){
  assert.equal(pictureArt(word),'');
 }
});
