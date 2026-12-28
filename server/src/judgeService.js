import { LANGUAGES } from './config.js';
export const normalize = s => (s ?? '').replace(/\r\n/g, '\n').split('\n').map(l => l.trimEnd()).join('\n').replace(/\n+$/, '');

async function call(path, options = {}) {
  const res = await fetch(`${process.env.COMPILER_BASE_URL}${path}`, {
    ...options, signal: AbortSignal.timeout(30000),
    headers: { 'Content-Type': 'application/json', 'X-Auth-Token': process.env.COMPILER_API_KEY },
  });
  if (!res.ok) throw Object.assign(new Error(`Compiler service error (${res.status})`), { status: 502 });
  return res.json();
}

export async function execute(language, source, stdin, expected) {
  let out = await call('/submissions?base64_encoded=false&wait=true', {
    method: 'POST', body: JSON.stringify({ language_id: LANGUAGES[language], source_code: source, stdin }),
  });
  for (let i = 0; i < 20 && out.token && !(out.status?.id > 2); i++) {
    await new Promise(r => setTimeout(r, 1000));
    out = await call(`/submissions/${out.token}?base64_encoded=false`);
  }
  if (!(out.status?.id > 2)) throw Object.assign(new Error('Compiler timed out'), { status: 502 });
  return {
    stdout: out.stdout ?? '', stderr: out.stderr ?? '', compileOutput: out.compile_output ?? '',
    time: out.time, memory: out.memory, status: out.status.description,
    passed: expected === undefined ? null : out.status.id === 3 && normalize(out.stdout) === normalize(expected),
  };
}
