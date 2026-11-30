import test from 'node:test';
import assert from 'node:assert/strict';
import {requiresWebLogin} from '../src/cloud.js';
test('web exige sessão e APK preserva acesso local',()=>{
 assert.equal(requiresWebLogin({protocol:'https:',hostname:'moraesijui.github.io'}),true);
 assert.equal(requiresWebLogin({protocol:'http:',hostname:'localhost'}),true);
 assert.equal(requiresWebLogin({protocol:'https:',hostname:'appassets.androidplatform.net'}),false);
 assert.equal(requiresWebLogin({protocol:'file:'}),false);
});
