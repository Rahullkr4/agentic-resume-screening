type Vocabulary = Record<string, readonly string[]>;

// Avoid lookbehind so the same matcher can run on Hermes.
export function compare(resume: string, job: string, skills: Vocabulary) {
  const normalize = (text: string) => text.normalize('NFKC').replace(/\s+/g, ' ');
  const profile = normalize(resume);
  const requirements = normalize(job);
  const matched: string[] = [];
  const missing: string[] = [];
  for (const [name, aliases] of Object.entries(skills)) {
    const terms = aliases.map(alias => alias.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&'));
    const pattern = new RegExp('(?:^|[^a-zA-Z0-9_])(?:' + terms.join('|') + ')(?![a-zA-Z0-9_])', 'i');
    if (pattern.test(requirements)) {
      (pattern.test(profile) ? matched : missing).push(name);
    }
  }
  const total = matched.length + missing.length;
  return { matched, missing, total, score: total ? Math.round(100 * matched.length / total) : null };
}

export type Report = ReturnType<typeof compare>;
export type Coaching = { summary: string; actions: string[]; questions: string[] };

export async function requestCoach(report: Report, signal: AbortSignal): Promise<Coaching> {
  const response = await fetch('https://agentic-resume-screening-pqr7.onrender.com/api/coach', {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ matched: report.matched, not_mentioned: report.missing }),
  });
  if (!response.ok) throw new Error('Coaching unavailable');
  const { coaching } = await response.json();
  if (typeof coaching?.summary !== 'string' ||
      ![coaching.actions, coaching.questions].every(items =>
        Array.isArray(items) && items.every(item => typeof item === 'string'))) {
    throw new Error('Invalid coaching response');
  }
  return coaching;
}
