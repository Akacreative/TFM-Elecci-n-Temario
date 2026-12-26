import type { IdeaItem } from '../types';

const EXAMPLES_BY_CODE: Record<string, string> = {
  '01': 'Un responsable filtra pedidos con retraso o incidencias y compara escenarios de coste por pedido. Olist no aporta márgenes reales: cualquier ahorro debe presentarse como una simulación con supuestos explícitos.',
  '02': 'Antes de la fecha prometida, un panel señala pedidos con mayor riesgo de llegar tarde para priorizar el seguimiento. El ejemplo evalúa alertas; no afirma que el retraso se haya evitado.',
  '03': 'Una pyme compara precios posibles ante distintos escenarios de demanda y coste eléctrico. El margen resultante sería simulado, porque M5 no incluye costes unitarios ni elasticidad causal.',
  '04': 'Para una categoría y un estado, se pronostican ventas y se comparan políticas de stock de seguridad. El nivel de inventario y el coste se simulan, ya que M5 no observa el stock real.',
  '05': 'Una pyme prueba escenarios de pedidos, cobros y capacidad para ver cuándo podría tensionarse su caja. Sin permiso para usar datos reales, los parámetros deben ser sintéticos y declararse como tales.',
  '06': 'Ante una señal de posible fallo, se comparan umbrales de inspección: revisar antes puede evitar una parada, pero genera falsas alarmas. El ejemplo contrasta ambos costes sin prometer ahorros observados.',
  '07': 'Con un perfil horario de consumo documentado o supuesto, se desplazan tareas flexibles a horas con precio previsto menor. El ahorro sería una simulación, no una factura real de una pyme.',
  '08': 'El modelo anticipa qué estaciones podrían quedarse sin bicicletas y simula una ruta de redistribución. Los datos no revelan la demanda que no pudo atenderse.',
  '09': 'Se agrupan clientes según compras, entregas y reseñas para proponer a qué incidencias dar prioridad. Olist no contiene margen ni coste de adquisición, así que el retorno de un cupón sería hipotético.',
  '10': 'Una cafetería compara escenarios de compra de café cuando cambia el precio de referencia. El coste puesto en tienda debe tratarse aparte y la fuente histórica aún requiere validación.',
  '11': 'Un equipo de revisión recibe primero las transacciones con mayor puntuación de riesgo y analiza el equilibrio entre alertas útiles y falsas alarmas. ULB cubre solo dos días y usa variables anonimizadas.',
  '12': 'Se comparan umbrales de aprobación y errores entre grupos para visualizar el intercambio entre riesgo y equidad. Es un análisis cuantitativo del dataset, no una certificación legal del AI Act.',
  '13': 'Una scorecard ordena solicitudes por riesgo estimado y se compara con un modelo más complejo usando costes de error explícitos. German Credit es pequeño y antiguo; no representa por sí solo la banca actual.',
  '14': 'Un restaurante agrupa temas de reseñas negativas —por ejemplo, espera o atención— y comprueba cómo se relacionan con las valoraciones. Las reseñas no permiten afirmar que una mejora cause más ventas.',
  '15': 'Una pyme elige un producto y compara países según comercio observado y crecimiento posterior. El radar se valida con datos cerrados hasta 2024; no garantiza que un mercado futuro vaya a crecer.',
  '16': 'Un anfitrión compara tarifas por temporada y zona y simula ingresos con distintos precios. El calendario de Inside Airbnb aproxima disponibilidad, no reservas confirmadas ni elasticidad causal.',
  '17': 'El radar agrupa ofertas de empleo por habilidades, provincia y perfil y detecta combinaciones demandadas. La prima salarial solo se estima si las ofertas publican salario; no se debe inventar ese dato.',
  '18': 'Se compara el valor estimado de jugadores con sus temporadas posteriores y traspasos para probar una selección de scouting. Valoraciones de Transfermarkt no equivalen al precio real de transferencia.',
};

export function getIdeaExample(idea: IdeaItem): string {
  return EXAMPLES_BY_CODE[idea.code] ??
    `Ejemplo ilustrativo: con «${idea.dataset}», el equipo podría estudiar «${idea.hypothesis}» y comunicar el resultado mediante «${idea.kpi}». Es una pregunta de análisis, no un resultado anticipado; hay que respetar las limitaciones de los datos: ${idea.dataRiskReason}`;
}
