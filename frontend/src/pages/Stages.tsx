import { ErrorBox, Loading, PageHead } from '../components/ui';
import { stageDeviationPct, stageExceedsTolerance } from '../domain/rules';
import { useProject } from '../hooks/gpf';

export function Stages() {
  const project = useProject();
  if (project.isPending) return <Loading />;
  if (project.isError) return <ErrorBox error={project.error} />;
  const { stages, budget_unit: u } = project.data;

  return (
    <div className="stack">
      <PageHead
        title="Estágios e tolerâncias"
        sub="Gestão por exceção (PRINCE2): quando um estágio estoura a tolerância de esforço, a decisão sobe para o nível acima e o monitor propõe um relatório de exceção."
      />
      {stages.map((s) => {
        const dev = stageDeviationPct(s);
        const exc = stageExceedsTolerance(s);
        const near = !exc && dev > 0;
        const width = Math.min(100, (s.spent / (s.budget * (1 + s.tolerance_pct / 100))) * 100);
        return (
          <section key={s.name} className="card" aria-label={s.name}>
            <div className="row between">
              <h2>{s.name}</h2>
              <span className={`badge ${exc ? 'lv-critico' : near ? 'lv-medio' : 'lv-baixo'}`}>
                {exc ? 'Em exceção' : near ? 'Perto do limite' : 'Dentro da tolerância'}
              </span>
            </div>
            <div className="bar" role="img" aria-label={`${s.spent} de ${s.budget} ${u} usados`}>
              <span className={exc ? 'over' : ''} style={{ width: `${width}%` }} />
            </div>
            <div className="row small muted" style={{ gap: 18 }}>
              <span>Orçado {s.budget} {u}</span>
              <span>Usado {s.spent} {u}</span>
              <span>Desvio {dev > 0 ? '+' : ''}{dev.toFixed(1)}%</span>
              <span>Tolerância {s.tolerance_pct}%</span>
            </div>
          </section>
        );
      })}
    </div>
  );
}
