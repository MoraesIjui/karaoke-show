import test from 'node:test';
import assert from 'node:assert/strict';
import {brazilianSongs,parseVideoId,embedUrl,searchUrl} from '../src/brazilian-karaoke.js';
test('links de vídeo restritos ao YouTube',()=>{
 assert.equal(parseVideoId('https://youtu.be/tfhwXKd1W_o'),'tfhwXKd1W_o');
 assert.equal(parseVideoId('https://www.youtube.com/watch?v=tfhwXKd1W_o'),'tfhwXKd1W_o');
 assert.equal(parseVideoId('https://youtube.com.evil.example/watch?v=tfhwXKd1W_o'),'');
 assert.equal(parseVideoId('javascript:alert(1)'),'');
 assert.equal(new URL(embedUrl('tfhwXKd1W_o')).hostname,'www.youtube-nocookie.com');
 assert.ok(brazilianSongs.every(s=>parseVideoId(s.id)));
 assert.ok(searchUrl('música gaúcha').includes('karaok'));
});
