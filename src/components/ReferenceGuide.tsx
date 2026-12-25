import { Calendar, BookOpen, CheckSquare, Scale } from 'lucide-react';
import { BENCHMARK_TFMS_2025, TEAM_PROFILES, UNIE_MILESTONES } from '../data/initialData';

export function ReferenceGuide() {
  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Intro heading */}
      <section className="border-b border-slate-200 pb-5 sm:pb-6">
        <p className="text-xs font-semibold tracking-wider text-[#7C1D30] uppercase">
          Plenaria 0 · Normativa y Referencias
        </p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-slate-950 sm:text-3xl lg:text-4xl">
          Guía rápida y calendario oficial UNIE
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
          Síntesis operativa del Máster Universitario en Analítica de Negocio. Tutor coordinador:{' '}
          <span className="font-medium text-slate-900">José Luis Matarranz</span>{' '}
          (<span className="break-all font-mono text-xs text-slate-700 sm:break-normal">joseluis.matarranz@universidadunie.com</span>).
        </p>
      </section>

      {/* 5-line guide for teammates */}
      <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
        <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-slate-950">
          <CheckSquare className="h-5 w-5 text-[#7C1D30]" aria-hidden="true" />
          <span>Guía en 5 líneas para probarlo con tus compañeros</span>
        </h2>
        <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-700">
          <li>
            <span className="font-mono font-semibold text-[#7C1D30] tabular-nums">1.</span>{' '}
            Entrad en la pestaña <span className="font-semibold text-slate-950">Votación</span> y elegid vuestro perfil (<span className="font-medium">Miembro A</span>, <span className="font-medium">B</span> o <span className="font-medium">C</span>). Podéis ajustar la estimación inicial o pulsar «Vaciar mis votos» para empezar de cero.
          </li>
          <li>
            <span className="font-mono font-semibold text-[#7C1D30] tabular-nums">2.</span>{' '}
            Puntuad del 1 al 5 cada criterio, activad un bloqueo si veis riesgo grave en los datos o poca afinidad, escribid un motivo breve si ponéis 1, 5 o bloqueo, y pulsad <span className="font-semibold text-slate-950">Confirmar mi voto</span>.
          </li>
          <li>
            <span className="font-mono font-semibold text-[#7C1D30] tabular-nums">3.</span>{' '}
            Cada compañero descarga su archivo con <span className="font-semibold text-slate-950">Exportar votos</span> y lo manda al grupo. Quien lo junte pulsa <span className="font-semibold text-slate-950">Importar votos</span> en <span className="font-semibold text-slate-950">Resumen</span> (los votos confirmados no se pierden).
          </li>
          <li>
            <span className="font-mono font-semibold text-[#7C1D30] tabular-nums">4.</span>{' '}
            En <span className="font-semibold text-slate-950">Resumen</span>, ajustad qué criterios importan más al grupo y probad la opción para equilibrar votantes estrictos y generosos. Pulsad en cualquier idea para ver paso a paso cómo sale su nota.
          </li>
          <li>
            <span className="font-mono font-semibold text-[#7C1D30] tabular-nums">5.</span>{' '}
            Usad <span className="font-semibold text-slate-950">Diagnosticar desacuerdos y adaptar alcance</span> para ver tensiones y preguntas del tribunal, y pulsad <span className="font-semibold text-slate-950">Resumen 13 ene</span> para copiar el texto final.
          </li>
        </ol>
      </section>

      {/* Normative grid + milestones */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-7">
          <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-slate-950">
            <Calendar className="h-5 w-5 text-[#7C1D30]" aria-hidden="true" />
            <span>Cronograma obligatorio (2026–2027)</span>
          </h2>
          <ol className="mt-5 divide-y divide-slate-100">
            {UNIE_MILESTONES.map((item) => {
              const isCritical =
                item.date.includes('13 ene') ||
                item.date.includes('03 feb') ||
                item.date.includes('19 may') ||
                item.date.includes('14–18 jun');
              return (
                <li
                  key={`${item.date}-${item.title}`}
                  className="flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:gap-6"
                >
                  <span
                    className={`w-auto shrink-0 font-mono text-xs font-medium tabular-nums sm:w-36 ${
                      isCritical ? 'text-[#7C1D30]' : 'text-slate-500'
                    }`}
                  >
                    {item.date}
                  </span>
                  <div>
                    <p className={`text-sm font-semibold ${isCritical ? 'text-slate-950' : 'text-slate-800'}`}>
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">{item.note}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-slate-950">
              <Scale className="h-5 w-5 text-[#7C1D30]" aria-hidden="true" />
              <span>Reglas clave de evaluación</span>
            </h2>
            <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-slate-700">
              <li>
                <span className="font-semibold text-slate-950">Tribunal y tutor:</span> 3 profesores evalúan la defensa. El tutor solo autoriza el depósito y <span className="font-semibold">no evalúa</span> ni está presente en la deliberación.
              </li>
              <li>
                <span className="font-semibold text-slate-950">Defensa individual:</span> presencial y pública. <span className="font-mono font-medium tabular-nums">10 min</span> de exposición + hasta <span className="font-mono font-medium tabular-nums">10 min</span> de preguntas sobre todo el TFM.
              </li>
              <li>
                <span className="font-semibold text-slate-950">Inscripción Anexo 1:</span> obligatoria e individual antes del 3 de febrero de 2027. Sin este trámite no se autoriza la defensa.
              </li>
              <li>
                <span className="font-semibold text-slate-950">Créditos y prácticas:</span> todos los créditos (incluidas las prácticas curriculares) deben estar aprobados al depositar el 19 de mayo de 2027.
              </li>
              <li>
                <span className="font-semibold text-slate-950">Autoría y formato:</span> 6 ECTS (150 h totales / 133,5 h autónomas), normativa APA 7.ª edición y declaración transparente del uso de IA. Confirmar con el tutor la modalidad de grupo de 3 antes del 13 de enero.
              </li>
            </ul>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
            <h2 className="font-display text-xl font-semibold text-slate-950">
              Perfiles del equipo
            </h2>
            <div className="mt-4 divide-y divide-slate-100">
              {TEAM_PROFILES.map((member) => (
                <div key={member.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="text-sm font-semibold text-slate-950">
                    {member.shortLabel} · <span className="font-normal text-slate-600">{member.roleTitle}</span>
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {member.background}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    <span className="font-medium text-slate-700">Sensibilidad:</span> {member.constraints}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Benchmark TFMs 2025 */}
      <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
        <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-slate-950">
          <BookOpen className="h-5 w-5 text-[#7C1D30]" aria-hidden="true" />
          <span>Benchmark: 3 TFM reales de UNIE (2025)</span>
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Puntos fuertes y flancos atacables observados en los trabajos adjuntos para elevar el listón de nuestra propuesta.
        </p>

        {/* Mobile benchmark cards */}
        <div className="mt-4 divide-y divide-slate-200 border-t border-b border-slate-200 md:hidden">
          {BENCHMARK_TFMS_2025.map((tfm) => (
            <article key={tfm.title} className="space-y-2.5 py-4 text-xs leading-relaxed">
              <div>
                <h3 className="text-sm font-semibold text-slate-950">{tfm.title}</h3>
                <p className="mt-0.5 text-slate-500">Tutor: {tfm.tutor}</p>
              </div>
              <div>
                <p className="font-semibold text-slate-900">Datos y método</p>
                <p className="mt-0.5 text-slate-700">{tfm.data}</p>
                <p className="mt-0.5 text-slate-500">{tfm.method}</p>
              </div>
              <div>
                <p className="font-semibold text-slate-900">Capa de negocio</p>
                <p className="mt-0.5 text-slate-700">{tfm.business}</p>
              </div>
              <div className="rounded-md bg-rose-50/70 px-3 py-2 text-rose-800">
                <p className="font-semibold text-rose-900">Punto débil visible</p>
                <p className="mt-0.5">{tfm.weakness}</p>
              </div>
            </article>
          ))}
        </div>

        {/* Desktop benchmark table */}
        <div className="clean-scroll mt-4 hidden overflow-x-auto border-t border-b border-slate-200 md:block">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pr-4 font-medium">Trabajo (2025)</th>
                <th className="px-3 py-2.5 font-medium">Tutor</th>
                <th className="px-3 py-2.5 font-medium">Datos y método</th>
                <th className="px-3 py-2.5 font-medium">Capa de negocio</th>
                <th className="py-2.5 pl-3 font-medium">Punto débil visible</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 align-top">
              {BENCHMARK_TFMS_2025.map((tfm) => (
                <tr key={tfm.title}>
                  <td className="py-3 pr-4 font-medium text-slate-950">{tfm.title}</td>
                  <td className="px-3 py-3 text-slate-700 whitespace-nowrap">{tfm.tutor}</td>
                  <td className="px-3 py-3 text-slate-700">
                    <p>{tfm.data}</p>
                    <p className="mt-1 text-slate-500">{tfm.method}</p>
                  </td>
                  <td className="px-3 py-3 text-slate-700">{tfm.business}</td>
                  <td className="py-3 pl-3 text-rose-800">{tfm.weakness}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
