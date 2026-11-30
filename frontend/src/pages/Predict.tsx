import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import type { MetricsIn } from '../api/client';
import { PageHead } from '../components/ui';
import { useApi, useProject } from '../hooks/gpf';

const FEATURE_LABEL: Record<string, string> = {
  technical_complexity: 'Complexidade técnica',
  scope_changes: 'Mudanças de escopo',
  team_turnover_pct: 'Rotatividade da equipe',
  spi: 'SPI (desempenho de prazo)',
  cpi: 'CPI (desempenho de custo)',
  technical_debt_hours: 'Dívida técnica',
};

export function Predict() {
  const api = useApi();
  const project = useProject();
  const [m, setM] = useState<Omit<MetricsIn, 'project_name'>>({
    technical_complexity: 7,
    scope_changes: 4,
    team_turnover_pct: 10,
    spi: 0.85,
    cpi: 0.84,
    technical_debt_hours: 120,
    risk_narrative: 'main e develop divergentes; três duplas sem entregáveis e PRs acumulados sem revisão.',
  });
  const predict = useMutation({ mutationFn: (x: MetricsIn) => api.predict(x) });
  const set = (k: keyof typeof m) => (e: { target: { value: string } }) =>
    setM((s) => ({ ...s, [k]: k === 'risk_narrative' ? e.target.value : Number(e.target.value) }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    predict.mutate({ ...m, project_name: project.data?.name ?? 'projeto' });
  };
  const r = predict.data;

  return (
    <div className="stack">
      <PageHead title="Risco preditivo" sub={<>Formulário de <code>POST /ml/predict</code>, que hoje existe só na branch <code>feat/ml-riscos-preditivos</code>.</>} />
      <div className="grid two">
        <form className="card" onSubmit={submit} aria-labelledby="metricas">
          <h2 id="metricas">Métricas do ciclo</h2>
          <div className="form-grid">
            <label className="label">Complexidade técnica (1–10)<input className="field" type="number" min={1} max={10} value={m.technical_complexity} onChange={set('technical_complexity')} /></label>
            <label className="label">Mudanças de escopo<input className="field" type="number" min={0} value={m.scope_changes} onChange={set('scope_changes')} /></label>
            <label className="label">Rotatividade (%)<input className="field" type="number" min={0} max={100} value={m.team_turnover_pct} onChange={set('team_turnover_pct')} /></label>
            <label className="label">Dívida técnica (h)<input className="field" type="number" min={0} value={m.technical_debt_hours} onChange={set('technical_debt_hours')} /></label>
            <label className="label">SPI<input className="field" type="number" step="0.01" min={0.01} value={m.spi} onChange={set('spi')} /></label>
            <label className="label">CPI<input className="field" type="number" step="0.01" min={0.01} value={m.cpi} onChange={set('cpi')} /></label>
          </div>
          <label className="label">Narrativa de risco<textarea className="field" value={m.risk_narrative} onChange={set('risk_narrative')} maxLength={5000} /></label>
          <div><button type="submit" className="btn" disabled={predict.isPending}>Executar predição</button></div>
        </form>

        <section className="card" aria-labelledby="resultado" aria-live="polite">
          <h2 id="resultado">Resultado</h2>
          {predict.isError && <p role="alert" className="banner">{predict.error.message}</p>}
          {!r && !predict.isError && <p className="muted" style={{ margin: 0 }}>Preencha as métricas e execute. O resultado mostra a probabilidade de estouro, a contingência sugerida e os fatores que mais pesaram.</p>}
          {r && (
            <>
              {r.estimated_locally && (
                <p className="banner" style={{ margin: 0 }}>Estimativa local de demonstração, com pesos fixos. Com a API ligada, quem responde é o modelo treinado do backend.</p>
              )}
              <div className="grid kpis">
                <div><div className="small muted">Prob. de estouro</div><div className="kpi-value">{Math.round(r.overrun_probability * 100)}%</div></div>
                <div><div className="small muted">Contingência</div><div className="kpi-value">{r.contingency_pct}%</div></div>
                <div><div className="small muted">Anomalia</div><div className="kpi-value">{r.is_anomaly ? 'sim' : 'não'}</div></div>
              </div>
              <strong className="small">Fatores que mais pesaram</strong>
              {r.drivers.map((d) => (
                <div key={d.feature} className="stack" style={{ gap: 4 }}>
                  <span className="small">{FEATURE_LABEL[d.feature] ?? d.feature} · {Math.round(d.weight * 100)}%</span>
                  <div className="bar" aria-hidden="true"><span style={{ width: `${Math.round(d.weight * 100)}%` }} /></div>
                </div>
              ))}
              {r.proposals.length > 0 && (
                <p className="small" style={{ margin: 0 }}>Proposta do agente: <strong>{r.proposals[0]?.summary}</strong>. {r.proposals[0]?.rationale}</p>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
