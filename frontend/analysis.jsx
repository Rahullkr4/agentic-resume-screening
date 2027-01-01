import React, { useEffect, useState, useRef } from 'react';
import { createRoot } from 'react-dom/client';

function Gaps({ data, category }) {
  const [filter, setFilter] = useState('all');
  const rows = data?.requirements.filter(skill =>
    filter === 'all' || data.hits.includes(skill) === (filter === 'matched'));
  return <>
    <h2>Skill gap analysis</h2>
    <article className="card">
      <label htmlFor="gap-filter">Filter by match status</label>
      <select id="gap-filter" value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="all">All skills</option>
        <option value="matched">Matched</option>
        <option value="missing">Not mentioned</option>
      </select>
      <div className="table-wrap" id="gap-table">
        {!data ? 'Run an analysis first.' : !rows.length ? 'No skills in this view.' :
          <table>
            <thead><tr><th>Skill</th><th>Category</th><th>Status</th><th>Evidence</th></tr></thead>
            <tbody>{rows.map(skill => {
              const hit = data.hits.includes(skill);
              return <tr key={skill}>
                <td>{skill}</td><td>{category(skill)}</td>
                <td className={hit ? 'good' : 'bad'}>{hit ? 'Matched' : 'Not mentioned'}</td>
                <td>{data.mentions.get(skill) || '—'}</td>
              </tr>;
            })}</tbody>
          </table>}
      </div>
    </article>
  </>;
}

function Coach({ data, active }) {
  const [config, setConfig] = useState(null);
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState(null);
  const [error, setError] = useState('');
  const request = useRef(null);

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    fetch('/api/coach/status', {
      cache: 'no-store',
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)])
    }).then(response => {
      if (!response.ok) throw new Error();
      return response.json();
    }).then(value => {
      if (!controller.signal.aborted) setConfig(value);
    }).catch(() => {
      if (!controller.signal.aborted) setConfig({ unavailable: true });
    });
    return () => controller.abort();
  }, [active]);

  useEffect(() => () => request.current?.abort(), []);

  async function generate() {
    if (!config?.enabled || !data?.requirements.length || busy) return;
    const controller = new AbortController();
    request.current = controller;
    const timer = setTimeout(() => controller.abort(), 70000);
    setBusy(true);
    setAnswer(null);
    setError('');
    try {
      const response = await fetch('/api/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ matched: data.hits, not_mentioned: data.misses })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(typeof payload.detail === 'string' ? payload.detail : 'Please retry later.');
      const result = payload.coaching;
      if (typeof result?.summary !== 'string' ||
          ![result.actions, result.questions].every(list =>
            Array.isArray(list) && list.every(item => typeof item === 'string'))) {
        throw new Error('Unexpected response. Please try again.');
      }
      setAnswer(result);
    } catch (err) {
      setError(controller.signal.aborted ? 'Request timed out. Try again.' : 'Coaching unavailable. ' + err.message);
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  }

  return <article className="card detail-card" id="coach-panel">
    <h3>AI Resume Coach</h3>
    <p className="muted">Get improvement suggestions and interview practice. Coaching won’t change your score.</p>
    <p id="coach-status" role="status">{!config ? 'Checking availability…' :
      config.enabled ? 'Model configured: ' + config.provider + ' / ' + config.model :
      config.unavailable ? 'Coaching is temporarily unavailable.' :
      'AI coaching is not configured. You can still review your results.'}</p>
    <p className="input-note">Generate sends only matched and missing skill names to the configured model. Your documents stay in your browser. Review suggestions before using them.</p>
    <button className="primary compact" type="button" id="coach-generate"
      disabled={!config?.enabled || !data?.requirements.length || busy} onClick={generate}>
      Generate AI coaching
    </button>
    <div id="coach-output" aria-live="polite">
      {busy ? 'Generating coaching…' : error}
      {answer && <>
        <h4>AI-generated summary</h4><p>{answer.summary}</p>
        <h4>Suggested changes</h4><ul>{answer.actions.map((a,i) => <li key={i}>{a}</li>)}</ul>
        <h4>Interview questions</h4><ol>{answer.questions.map((q,i) => <li key={i}>{q}</li>)}</ol>
      </>}
    </div>
  </article>;
}

function Insights({ data, active }) {
  return <>
    <h2>Resume insights</h2>
    <article className="card" id="insight-content">
      {!data ? 'Run an analysis first.' : <>
        <h3>Matched strengths</h3>
        <p>{data.hits.join(', ') || 'No supported job skills matched.'}</p>
        <h3>Skills to review</h3>
        <p>{data.misses.length ? data.misses.join(', ') + '. Add an example only if you have relevant experience.' :
          data.requirements.length ? 'All supported job skills were mentioned.' : 'No supported job skills found.'}</p>
        <p>Keyword coverage measures mentions only. It cannot assess proficiency.</p>
      </>}
    </article>
    <Coach data={data} active={active}/>
  </>;
}

// Remount on a new analysis to discard stale advice and cancel pending requests.
export function mountAnalysis(category) {
  const gaps = createRoot(document.getElementById('gaps-page'));
  const insights = createRoot(document.getElementById('insights-page'));
  let previous, revision = 0;
  return (data, page) => {
    if (data !== previous) revision++;
    previous = data;
    gaps.render(<Gaps key={revision} data={data} category={category}/>);
    insights.render(<Insights key={revision} data={data} active={page === 'insights'}/>);
  };
}
