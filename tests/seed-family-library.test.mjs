import test from 'node:test';
import assert from 'node:assert/strict';
import {makeTrackMetadata} from '../tools/seed-family-library.mjs';
test('preserva LRC, notas e atribuição UltraStar',()=>{
 const p={bpm:120,lines:[{start:1.2,end:2.2,text:'Minha voz',words:[{text:'Minha',start:1.2,end:1.7,midi:60},{text:'voz',start:1.7,end:2.2,midi:62}]}]};
 const m=makeTrackMetadata(p,'Licença teste','https://example.com',3);
 assert.match(m.lyrics_lrc,/\[00:01\.200\]Minha voz/);
 assert.equal(m.notes_map.length,2);
 const data=JSON.parse(Buffer.from(m.lyrics_lrc.match(/\[ks-ultrastar:([A-Za-z0-9+/=]+)\]/)[1],'base64'));
 assert.deepEqual(data.lines,p.lines);assert.equal(data.licenseText,'Licença teste');
});
