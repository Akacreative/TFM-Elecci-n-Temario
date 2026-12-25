import { AlertTriangle, Calculator, Database, Layers, ShieldAlert, X } from 'lucide-react';
import type { MemberId, ScoredIdea } from '../types';
import { IdeaDossierPanel } from './IdeaDossierPanel';
import { RiskIndicator } from './RiskIndicator';

interface ScoreBreakdownDrawerProps {
  scoredIdea: ScoredIdea | null;
  onClose: () => void;
  onJumpToVote: (memberId: MemberId) => void;
}

const MEMBER_LABELS: Record<MemberId, string> = {
  A: 'Aimane (Ingeniería)',
  B: 'Stalin Jaramillo (Banca / Cafetería)',
  C: 'José Antonio (E-commerce / Amazon)',
};

export function ScoreBreakdownDrawer({
  scoredIdea,
  onClose,
  onJumpToVote,
}: ScoreBreakdownDrawerProps) {
  if (!scoredIdea) return null;

  const { idea } = scoredIdea;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 backdrop-blur-[1px] sm:items-stretch sm:justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-idea-title"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up flex h-[94dvh] w-full flex-col rounded-t-2xl border-t border-slate-200 bg-white shadow-2xl sm:h-full sm:max-w-2xl sm:rounded-none sm:border-t-0 sm:border-l"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-slate-300 sm:hidden"
          aria-hidden="true"
        />
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:gap-4 sm:px-6 sm:py-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span className="font-mono font-medium text-slate-900 tabular-nums">
                #{String(scoredIdea.rank).padStart(2, '0')} en ranking
              </span>
              <span>·</span>
              <span className="font-mono tabular-nums">Ref. {idea.code}</span>
              <span>·</span>
              <span>{idea.sector}</span>
              <span>·</span>
              <RiskIndicator level={idea.dataRisk} compact />
            </div>
            <h2
              id="drawer-idea-title"
              className="mt-1.5 font-display text-xl font-semibold leading-tight text-slate-950 sm:text-2xl"
            >
              {idea.title}
            </h2>
            <p className="mt-1.5 text-sm italic text-slate-600">
              “{idea.academicTitle}”
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar desglose"
            className="-mr-1.5 -mt-1 flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 sm:mr-0 sm:mt-0 sm:min-h-0 sm:min-w-0 sm:p-1.5"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="pb-safe flex-1 space-y-6 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {/* Score headline strip */}
          <div className="grid grid-cols-2 gap-3 border-b border-slate-200 pb-5 sm:grid-cols-4 sm:gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500">Nota final</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#7C1D30] tabular-nums">
                {scoredIdea.finalScore.toFixed(1)}
              </p>
              <p className="text-[11px] text-slate-500">sobre 100</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Nota media</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {scoredIdea.baseScore.toFixed(1)}
              </p>
              <p className="text-[11px] text-slate-500">
                {scoredIdea.usedZScore ? 'reequilibrada (z-score)' : 'sin ajustes'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Acuerdo</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {scoredIdea.consensusIndex.toFixed(0)}%
              </p>
              <p className="text-[11px] text-slate-500 tabular-nums">
                −{scoredIdea.consensusPenalty.toFixed(2)} pts · diferencia media: {scoredIdea.avgDispersion.toFixed(2)}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Bloqueos</p>
              <p
                className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                  scoredIdea.vetoPenalty > 0 ? 'text-rose-700' : 'text-slate-900'
                }`}
              >
                −{scoredIdea.vetoPenalty.toFixed(0)}
              </p>
              <p className="text-[11px] text-slate-500">
                {scoredIdea.activeVetos.length} activo{scoredIdea.activeVetos.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          {/* Active vetos callout */}
          {scoredIdea.activeVetos.length > 0 && (
            <section className="rounded-md bg-rose-50 px-4 py-3 text-sm text-rose-900">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldAlert className="h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
                <span>Bandera roja: veto activo en esta propuesta</span>
              </div>
              <ul className="mt-2 space-y-1.5 text-xs text-rose-800">
                {scoredIdea.activeVetos.map((veto) => (
                  <li key={`${veto.memberId}-${veto.type}`}>
                    <span className="font-semibold">Miembro {veto.memberId}</span> ·{' '}
                    {veto.type === 'riesgo_datos'
                      ? 'Riesgo de datos (−12 pts)'
                      : 'Poco atractivo para el grupo (−10 pts)'}
                    {veto.comment ? ` — “${veto.comment}”` : ' — Sin comentario registrado.'}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Shared dataset alert */}
          {idea.sharedDatasetGroup && (
            <div className="flex items-start gap-2.5 rounded-md bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>
                <span className="font-semibold">Dataset compartido:</span> {idea.sharedDatasetGroup}. Evalúalas como alternativas mutuamente excluyentes.
              </span>
            </div>
          )}

          {/* Editorial proposal dossier */}
          <IdeaDossierPanel idea={idea} variant="drawer" />

          {/* Mathematical audit steps */}
          <section>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-950">
              <Calculator className="h-4 w-4 text-[#7C1D30]" aria-hidden="true" />
              <span>Cómo se ha calculado esta nota</span>
            </h3>
            <p className="mt-1 text-[11px] text-slate-500">
              Equivalencia de escala: 1 = 0 pts · 3 = 50 pts · 5 = 100 pts.
            </p>
            <ol className="clean-scroll mt-2.5 space-y-1.5 overflow-x-auto rounded-md bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-800 tabular-nums sm:p-4 sm:text-xs">
              {scoredIdea.formulaSteps.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>
          </section>

          {/* Criteria matrix */}
          <section>
            <h3 className="text-sm font-semibold text-slate-950">
              Matriz de puntuaciones por criterio
            </h3>
            {/* Mobile criteria cards */}
            <div className="mt-3 divide-y divide-slate-200 border-t border-b border-slate-200 sm:hidden">
              {scoredIdea.criteriaBreakdown.map((row) => (
                <div key={row.key} className="space-y-2 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900">{row.label}</p>
                      <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                        Peso {row.normalizedWeight.toFixed(1)}% · Desacuerdo {row.stdDev.toFixed(2)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right font-mono tabular-nums">
                      <p className="text-sm font-semibold text-[#7C1D30]">
                        {row.weightedPoints.toFixed(2)}
                      </p>
                      <p className="text-[10px] text-slate-500">aporte</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 rounded-md bg-slate-50 p-2 font-mono text-xs tabular-nums">
                    {(['A', 'B', 'C'] as MemberId[]).map((m) => {
                      const raw = row.rawScores[m];
                      const eff = row.effectiveScores[m];
                      const showBoth =
                        scoredIdea.usedZScore && raw !== null && eff !== null && raw !== eff;
                      return (
                        <div key={m} className="text-center">
                          <span className="block text-[10px] text-slate-500">{m}</span>
                          {raw === null ? (
                            <span className="text-slate-300">—</span>
                          ) : showBoth ? (
                            <span className="font-medium text-slate-900">
                              {eff?.toFixed(2)}
                              <span className="block text-[9px] text-slate-400">({raw})</span>
                            </span>
                          ) : (
                            <span className="font-medium text-slate-900">{raw}</span>
                          )}
                        </div>
                      );
                    })}
                    <div className="text-center">
                      <span className="block text-[10px] text-slate-500">Media</span>
                      <span className="font-semibold text-slate-900">
                        {row.meanScore > 0 ? row.meanScore.toFixed(2) : '—'}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop criteria table */}
            <div className="clean-scroll mt-3 hidden overflow-x-auto border-t border-b border-slate-200 sm:block">
              <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 pr-3 font-medium">Criterio</th>
                    <th className="px-2 py-2.5 text-right font-medium">Peso</th>
                    <th className="px-2 py-2.5 text-right font-medium">A</th>
                    <th className="px-2 py-2.5 text-right font-medium">B</th>
                    <th className="px-2 py-2.5 text-right font-medium">C</th>
                    <th className="px-2 py-2.5 text-right font-medium">Media</th>
                    <th className="px-2 py-2.5 text-right font-medium" title="Diferencia entre A, B y C (0 = coinciden todos)">Desacuerdo</th>
                    <th className="py-2.5 pl-2 text-right font-medium" title="Puntos que suma este criterio a la nota media">Aporte</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {scoredIdea.criteriaBreakdown.map((row) => (
                    <tr key={row.key}>
                      <td className="py-2.5 pr-3 font-sans font-medium text-slate-900">
                        {row.label}
                      </td>
                      <td className="px-2 py-2.5 text-right text-slate-600">
                        {row.normalizedWeight.toFixed(1)}%
                      </td>
                      {(['A', 'B', 'C'] as MemberId[]).map((m) => {
                        const raw = row.rawScores[m];
                        const eff = row.effectiveScores[m];
                        const showBoth = scoredIdea.usedZScore && raw !== null && eff !== null && raw !== eff;
                        return (
                          <td key={m} className="px-2 py-2.5 text-right text-slate-800">
                            {raw === null ? (
                              <span className="text-slate-300">—</span>
                            ) : showBoth ? (
                              <span title={`Bruto: ${raw} → z-score: ${eff?.toFixed(2)}`}>
                                {eff?.toFixed(2)}
                                <span className="block text-[10px] text-slate-400">({raw})</span>
                              </span>
                            ) : (
                              raw
                            )}
                          </td>
                        );
                      })}
                      <td className="px-2 py-2.5 text-right font-medium text-slate-900">
                        {row.meanScore > 0 ? row.meanScore.toFixed(2) : '—'}
                      </td>
                      <td className="px-2 py-2.5 text-right text-slate-500">
                        {row.stdDev.toFixed(2)}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-semibold text-[#7C1D30]">
                        {row.weightedPoints.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {scoredIdea.usedZScore && (
              <p className="mt-2 text-[11px] text-slate-500 tabular-nums">
                Ajuste para equilibrar votantes estrictos y generosos:{' '}
                {(['A', 'B', 'C'] as MemberId[])
                  .map((m) => {
                    const s = scoredIdea.voterStatsUsed[m];
                    return `${m} (media ${s.mean.toFixed(2)}, variación ${s.stdDev.toFixed(2)}, ${s.count} notas)`;
                  })
                  .join(' · ')}
              </p>
            )}
          </section>

          {/* Member comments & jump links */}
          <section>
            <h3 className="text-sm font-semibold text-slate-950">
              Votos y comentarios del equipo
            </h3>
            <div className="mt-3 divide-y divide-slate-200 border-t border-b border-slate-200">
              {scoredIdea.memberContributions.map((mc) => (
                <div key={mc.memberId} className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-900">
                        {MEMBER_LABELS[mc.memberId]}
                      </span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        {mc.effectiveWeightedScore !== null
                          ? `${mc.effectiveWeightedScore.toFixed(1)}/100`
                          : 'Sin puntuar'}
                      </span>
                      {!mc.confirmed && (
                        <span className="text-[11px] text-amber-800">
                          · Estimación inicial (sin confirmar)
                        </span>
                      )}
                      {mc.veto !== 'ninguno' && (
                        <span className="text-[11px] font-medium text-rose-700">
                          · Veto: {mc.veto === 'riesgo_datos' ? 'Riesgo de datos' : 'Poco atractivo'}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {mc.comment || 'Sin comentario registrado.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onJumpToVote(mc.memberId)}
                    className="inline-flex min-h-[40px] shrink-0 items-center self-start text-xs font-medium text-[#7C1D30] underline-offset-2 hover:underline sm:min-h-0"
                  >
                    Editar voto {mc.memberId}
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Dataset & academic sheet */}
          <section className="space-y-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-950">
              <Database className="h-4 w-4 text-[#7C1D30]" aria-hidden="true" />
              <span>Ficha de datos, hipótesis y límites honestos</span>
            </h3>
            <dl className="grid gap-3 text-xs leading-relaxed sm:grid-cols-2">
              <div className="sm:col-span-2">
                <dt className="font-semibold text-slate-900">Dataset principal</dt>
                <dd className="mt-0.5 text-slate-700">
                  {idea.dataset}{' '}
                  <span className="text-slate-500">— {idea.datasetNotes}</span>
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="font-semibold text-slate-900">Evaluación del riesgo de datos</dt>
                <dd className="mt-0.5 flex flex-col gap-1 text-slate-700">
                  <RiskIndicator level={idea.dataRisk} />
                  <span>{idea.dataRiskReason}</span>
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="font-semibold text-slate-900">Hipótesis / pregunta de negocio</dt>
                <dd className="mt-0.5 text-slate-700">{idea.hypothesis}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-900">Stack técnico previsto</dt>
                <dd className="mt-0.5 text-slate-700">{idea.stack}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-900">KPI económico principal</dt>
                <dd className="mt-0.5 text-slate-700">{idea.kpi}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="font-semibold text-slate-900">Plan B metodológico</dt>
                <dd className="mt-0.5 text-slate-700">{idea.planB}</dd>
              </div>
            </dl>
          </section>

          {/* Role split */}
          <section className="pb-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-950">
              <Layers className="h-4 w-4 text-[#7C1D30]" aria-hidden="true" />
              <span>Reparto sugerido (defensa individual 10 + 10 min)</span>
            </h3>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-700">
              <li>
                <span className="font-semibold text-slate-950">Aimane:</span> {idea.roleSplit.A}
              </li>
              <li>
                <span className="font-semibold text-slate-950">Stalin Jaramillo:</span> {idea.roleSplit.B}
              </li>
              <li>
                <span className="font-semibold text-slate-950">José Antonio:</span> {idea.roleSplit.C}
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
