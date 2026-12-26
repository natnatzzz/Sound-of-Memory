import { SCENARIOS } from './scenarios.mjs';
import { trialStats } from './analytics.mjs';

function groupById(rows, key) {
 const groups = new Map();
 for (const row of rows) {
  if (!groups.has(row[key])) groups.set(row[key], []);
  groups.get(row[key]).push(row);
 }
 return groups;
}

// Only expose complete attempts to the dashboard, including its CSV export.
export async function dashboardData(db) {
 const { rows: candidates } = await db.query(`
  SELECT id, age, gender, location, started_at, completed_at, status
  FROM sessions WHERE status = 'completed' AND completed_at IS NOT NULL
  ORDER BY started_at DESC`);
 const { rows: tests } = await db.query(`
  SELECT id, session_id, scenario, status FROM trials
  WHERE session_id = ANY($1::text[]) ORDER BY position`, [candidates.map(s => s.id)]);

 const bySession = groupById(tests, 'session_id');
 const sessions = [], trials = [];
 for (const { location, ...session } of candidates) {
  const attempt = bySession.get(session.id) ?? [];
  if (attempt.length !== SCENARIOS.length) continue;
  const completed = new Set(attempt.filter(t => t.status === 'completed').map(t => t.scenario));
  // Earlier eight-condition tests used Pop in the slot now occupied by Rap.
  if (!SCENARIOS.every(s => completed.has(s.id) || (s.id === 'rap' && completed.has('pop')))) continue;

  let country;
  try { country = JSON.parse(location)?.country; } catch {}
  sessions.push({ ...session, country: country || 'Unknown' });
  trials.push(...attempt);
 }
 if (!sessions.length) return { sessions, trials, rounds: [] };
 const { rows: rounds } = await db.query(`
  SELECT trial_id, sequence, response_ms, outcome, digit_ms, volume
  FROM trial_rounds WHERE trial_id = ANY($1::text[])`, [trials.map(t => t.id)]);
 const byTrial = groupById(rounds, 'trial_id');
 return { sessions, trials: trials.map(t => trialStats(t, byTrial.get(t.id) ?? [])), rounds };
}
