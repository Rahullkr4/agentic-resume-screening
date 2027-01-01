import {test} from 'node:test';
import assert from 'node:assert/strict';
import skills from './skills.json' with {type:'json'};
import {compare, requestCoach} from './match.ts';

test('deduplicates aliases and computes coverage', () => {
  assert.deepEqual(compare('Python, SQL, FastAPI','React.js React Python SQL FastAPI',skills),
    {matched:['Python','SQL','FastAPI'], missing:['React'], total:4, score:75});
});
test('rejects substrings and handles no supported requirements', () => {
  assert.equal(compare('SQL','SQLite Pythonista',skills).score,null);
  assert.equal(compare('JavaScript','Java',skills).score,0);
  assert.equal(compare('PowerBI','power   bi',skills).score,100);
});
test('only skill names reach the API and failures are recoverable', async t => {
  const report=compare('Private Candidate Python','Private Company Python Git',skills);
  const signal=new AbortController().signal;
  const fake=t.mock.method(globalThis,'fetch',async (url,init)=>{
    assert.equal(init.signal,signal);
    assert.deepEqual(JSON.parse(init.body),{matched:['Python'],not_mentioned:['Git']});
    return Response.json({coaching:{summary:'OK',actions:['Action'],questions:['Q']}});
  });
  assert.equal((await requestCoach(report,signal)).summary,'OK');
  fake.mock.mockImplementation(async()=>new Response(null,{status:503}));
  await assert.rejects(requestCoach(report,signal),/unavailable/);
  fake.mock.mockImplementation(async()=>Response.json({coaching:{summary:'incomplete'}}));
  await assert.rejects(requestCoach(report,signal),/Invalid/);
});
