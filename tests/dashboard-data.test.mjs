import test from 'node:test';
import assert from 'node:assert/strict';
import { dashboardData } from '../lib/dashboard-data.mjs';
import { SCENARIOS } from '../lib/scenarios.mjs';

function attempt(id) {
 return SCENARIOS.map(s => ({ id: id+'-'+s.id, session_id:id, scenario:s.id, status:'completed' }));
}

test('dashboard restricts sessions, export trials and rounds to complete attempts', async () => {
 const partial = attempt('partial'), duplicate = attempt('duplicate');
 partial[7].status = 'active';
 duplicate[7].scenario = duplicate[0].scenario;
 const complete = attempt('complete').reverse();
 const tests = [...complete, ...partial, ...duplicate, ...attempt('short').slice(0,7)];
 const candidates = ['complete','partial','duplicate','short','legacy'].map(id => ({ id, location:'{"country":"US"}' }));
 const data = await dashboardData({ async query(sql, params) {
  if (sql.includes('FROM sessions')) {
   assert.match(sql,/status = 'completed' AND completed_at IS NOT NULL/);
   return {rows:candidates};
  }
  if (sql.includes('FROM trials')) return {rows:tests};
  assert.match(sql,/FROM trial_rounds WHERE trial_id = ANY/);
  assert.deepEqual(params[0],complete.map(t => t.id));
  return {rows:params[0].map(trial_id => ({trial_id, sequence:'123', outcome:'correct'}))};
 }});
 assert.deepEqual(data.sessions,[{id:'complete',country:'US'}]);
 assert.equal(data.rounds.length,8);
 assert.equal(data.trials.length,8);
 assert.ok(data.trials.every(t => t.session_id==='complete' && t.submitted===1));
});

test('no completed tests returns an empty dashboard', async () => {
 const data = await dashboardData({query:async () => ({rows:[]})});
 assert.deepEqual(data,{sessions:[],trials:[],rounds:[]});
});

test('completed earlier tests keep their original Pop condition', async () => {
 const tests = attempt('earlier');
 tests.find(t => t.scenario === 'rap').scenario = 'pop';
 const rows = [[{id:'earlier'}],tests,[]];
 const data = await dashboardData({query:async () => ({rows:rows.shift()})});
 assert.equal(data.sessions.length,1);
 assert.equal(data.trials.length,8);
 assert.ok(data.trials.some(t => t.scenario === 'pop'));
 assert.ok(!data.trials.some(t => t.scenario === 'rap'));
});
