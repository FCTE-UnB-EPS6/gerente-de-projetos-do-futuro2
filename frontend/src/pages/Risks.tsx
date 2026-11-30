import { useState, type FormEvent } from 'react';
import { ErrorBox, Loading, PageHead, RiskBadge } from '../components/ui';
import { LEVEL_LABEL, levelFromScore, rankRisks, validateRisk } from '../domain/rules';
import { useAddRisk, useProject } from '../hooks/gpf';

const SCALE = [1, 2, 3, 4, 5];
const empty = { code: '', description: '', owner: '', response: '', probability: 3, impact: 3 };

export function Risks() {
  const project = useProject();
  const add = useAddRisk();
  const [form, setForm] = useState(empty);
  const [error, setError] = useState<string | null>(null);

  if (project.isPending) return <Loading />;
  if (project.isError) return <ErrorBox error={project.error} />;
  const risks = project.data.risks;
  const score = form.probability * form.impact;
  const level = levelFromScore(score);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const risk = { ...form, code: form.code.trim(), description: form.description.trim(), owner: form.owner.trim(), response: form.response.trim() };
    const err = validateRisk(risk, risks) ?? (!risk.description ? 'descreva o risco' : null) ?? (!risk.owner ? 'informe o responsável' : null);
    if (err) return setError(err);
    setError(null);
    add.mutate(risk, { onSuccess: () => setForm(empty), onError: (e2) => setError(e2.message) });
  };

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="stack">
      <PageHead title="Riscos" sub="PMBOK: domínio de riscos · PRINCE2: prática de risco · PM4R: matriz de riscos" />
      <div className="grid two">
        <section className="card" aria-labelledby="matriz">
          <h2 id="matriz">Matriz probabilidade × impacto</h2>
          <div className="matrix" role="table" aria-label="Quantidade de riscos por probabilidade e impacto">
            {[5, 4, 3, 2, 1].map((p) => (
              <div key={p} role="row" style={{ display: 'contents' }}>
                <span className="axis" role="rowheader">P{p}</span>
                {SCALE.map((i) => {
                  const n = risks.filter((r) => r.probability === p && r.impact === i).length;
                  return (
                    <div key={i} role="cell" className={`cell lv-${levelFromScore(p * i)}`} title={`P${p} × I${i} = ${p * i}`} aria-label={`P${p} I${i}: ${n} risco(s)`}>
                      {n || ''}
                    </div>
                  );
                })}
              </div>
            ))}
            <span />
            {SCALE.map((i) => (
              <span key={i} className="axis">I{i}</span>
            ))}
          </div>
          <p className="small muted" style={{ margin: 0 }}>Faixas do domínio: crítico ≥ 20, alto ≥ 12, médio ≥ 5.</p>
        </section>

        <form className="card" onSubmit={submit} aria-labelledby="novo-risco" noValidate>
          <h2 id="novo-risco">Avaliar e registrar risco</h2>
          <div className="form-grid">
            <label className="label">Código<input className="field" value={form.code} onChange={(e) => set('code', e.target.value)} placeholder="R07" /></label>
            <label className="label">Responsável<input className="field" value={form.owner} onChange={(e) => set('owner', e.target.value)} placeholder="Dupla ou pessoa" /></label>
          </div>
          <label className="label">Descrição<input className="field" value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="O que pode dar errado" /></label>
          <div className="form-grid">
            <label className="label">Probabilidade (1–5)
              <select className="field" value={form.probability} onChange={(e) => set('probability', Number(e.target.value))}>
                {SCALE.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <label className="label">Impacto (1–5)
              <select className="field" value={form.impact} onChange={(e) => set('impact', Number(e.target.value))}>
                {SCALE.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          </div>
          <label className="label">Plano de resposta (opcional)<input className="field" value={form.response} onChange={(e) => set('response', e.target.value)} /></label>
          <div className="row between note" aria-live="polite">
            <span>Score <strong>{score}</strong>, mesma regra de <code>POST /risks/assess</code></span>
            <span className={`badge lv-${level}`}>{LEVEL_LABEL[level]}</span>
          </div>
          {error && <p role="alert" className="error" style={{ margin: 0 }}>{error}</p>}
          <div><button type="submit" className="btn" disabled={add.isPending}>Registrar risco</button></div>
        </form>
      </div>

      <section className="card" aria-labelledby="registro">
        <h2 id="registro">Registro de riscos (ordenado por score)</h2>
        <div className="table-wrap">
          <table style={{ minWidth: 760 }}>
            <thead>
              <tr><th>Código</th><th>Descrição</th><th>P</th><th>I</th><th>Nível</th><th>Responsável</th><th>Resposta</th></tr>
            </thead>
            <tbody>
              {rankRisks(risks).map((r) => (
                <tr key={r.code}>
                  <td><strong>{r.code}</strong></td>
                  <td>{r.description}</td>
                  <td>{r.probability}</td>
                  <td>{r.impact}</td>
                  <td><RiskBadge risk={r} /></td>
                  <td>{r.owner}</td>
                  <td className="muted">{r.response || 'sem resposta definida'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
