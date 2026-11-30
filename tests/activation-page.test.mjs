import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('Ativação e login principal utilizam o mesmo Supabase dedicado',async()=>{
 const page=await readFile(new URL('../ativar-conta.html',import.meta.url),'utf8');
 const activation=await readFile(new URL('../src/activate-account.js',import.meta.url),'utf8');
 const current=await readFile(new URL('../src/cloud-config.js',import.meta.url),'utf8');
 assert.match(page,/src\/activate-account\.js/);
 assert.match(activation,/import \{CLOUD\} from '\.\/cloud-config\.js'/);
 assert.match(activation,/\/auth\/v1\/recover/);
 assert.match(activation,/\/auth\/v1\/user/);
 assert.match(activation,/\/rest\/v1\/ks_admins/);
 assert.match(activation,/history\.replaceState/);
 assert.doesNotMatch(activation,/service_role|sb_secret_/);
 assert.doesNotMatch(activation,/cxufykhucwzexcogxull/);
 assert.match(current,/zpoxuqjmjgxlxvwdzwps/);
 assert.doesNotMatch(current,/cxufykhucwzexcogxull/);
 assert.match(activation,/const AUTH_URL = CLOUD\.url/);
});
