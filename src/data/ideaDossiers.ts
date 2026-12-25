import type { IdeaItem } from '../types';

export interface IdeaDossier {
  overview: string;
  problemToSolve: string;
  masterFit: string;
  curiosity: string;
  interestingQuestions: string[];
}

export const IDEA_DOSSIERS: Record<string, IdeaDossier> = {
  'profit-leaks-olist': {
    overview:
      'Consiste en auditar cerca de 100.000 pedidos de un marketplace real (Olist) para descubrir en qué pedidos, categorías o vendedores se está perdiendo dinero sin darse cuenta —por envíos que se comen el margen, retrasos, cancelaciones o devoluciones implícitas— y construir un detector que priorice qué casos corregir primero.',
    problemToSolve:
      'En comercio electrónico es habitual facturar mucho y ganar poco porque los costes ocultos (flete desproporcionado frente al precio del producto, incidencias y reseñas negativas) se diluyen en la media mensual. El negocio no ve qué líneas o vendedores están destruyendo valor hasta que ya es tarde.',
    masterFit:
      'Encaja de lleno con dos líneas sugeridas por el tutor coordinador José Luis Matarranz en la Plenaria 0: análisis de rentabilidad por cliente y línea de producto, y detección de desviaciones mediante cuadros de mando BI. Combina operaciones/procesos (A), control de costes y margen (B) y operativa de marketplace (C), y se defiende muy bien en 10 minutos con un panel interactivo de fugas en reales/euros.',
    curiosity:
      'En lugar de hacer el típico tablero descriptivo de «cuánto se vendió», convierte la analítica en un buscador de dinero que se escapa: permite mostrar al tribunal cuánto margen cambia al intervenir solo sobre un pequeño grupo de pedidos o vendedores críticos.',
    interestingQuestions: [
      '¿Qué productos parecen rentables por facturación pero se vuelven deficitarios cuando el coste de transporte supera cierto porcentaje del ticket?',
      '¿Se concentran los retrasos y las malas reseñas en unos pocos vendedores o rutas logísticas concretas (efecto Pareto)?',
      '¿Cómo distinguir una «fuga» imputable al vendedor de un problema estructural de distancia geográfica en Brasil?',
    ],
  },
  'logistica-predictiva-olist': {
    overview:
      'Un modelo predictivo que estima antes de que ocurra qué pedidos de un marketplace llegarán tarde, combinando distancias, categorías, vendedor y calendario, y traduce esa probabilidad en acciones preventivas (alertar al cliente, ajustar la promesa de entrega o cambiar de vendedor/operador).',
    problemToSolve:
      'Un retraso no solo cuesta reclamaciones: hunde la puntuación de la reseña y la confianza del cliente. Las tiendas suelen reaccionar cuando el cliente ya se ha quejado, en lugar de anticipar qué pedidos tienen riesgo real de incumplir la fecha prometida.',
    masterFit:
      'Conecta directamente con las asignaturas de Logística y Operaciones e Inteligencia de Clientes que imparte el tutor coordinador, y aplica modelos supervisados con objetivo de negocio claro (Plenaria 0). Aporta un reparto natural entre A (plazos, capacidad y variabilidad), B (coste de compensaciones y retorno) y C (promesa de entrega y experiencia e-commerce).',
    curiosity:
      'Permite probar con datos reales (99.441 pedidos y 99.224 reseñas) hasta qué punto una fecha estimada demasiado optimista castiga la valoración del cliente incluso cuando el envío tarda lo mismo que otro pedido.',
    interestingQuestions: [
      '¿Pesa más en la reseña negativa el retraso real en días o el incumplimiento respecto a la fecha prometida al comprador?',
      '¿Conviene intervenir antes enviando un aviso proactivo o compensando con un cupón solo cuando el riesgo supera un umbral de coste-beneficio?',
      'Si Olist ya incluye una fecha estimada de entrega, ¿en qué casos nuestro modelo mejora esa referencia simple (línea base)?',
    ],
  },
  'pricing-dinamico-m5-redata': {
    overview:
      'Es un motor de simulación que evalúa cómo proteger el margen de un negocio cuando suben de golpe sus costes variables (como la electricidad o los insumos), comparando estrategias de subir precio de forma selectiva frente a absorber el golpe o ajustar surtido y promociones.',
    problemToSolve:
      'Cuando se disparan los costes de energía o materia prima, muchas pymes o comercios suben precios a ojo (perdiendo ventas) o no los tocan (quemando margen). Falta una herramienta cuantitativa que conecte shocks de costes con elasticidad y decisión de precio.',
    masterFit:
      'Responde literalmente a uno de los temas recomendados en la Plenaria 0: «análisis de elasticidad de precios y simulación de estrategias de pricing dinámico». Une economía de precios y costes (B y C) con modelado y simulación reproducible (A), muy fácil de enseñar en 10 minutos con deslizadores de escenario.',
    curiosity:
      'Integra dos mundos que suelen analizarse por separado: datos masivos de ventas minoristas (M5 de Walmart, 42.840 series diarias) con el mercado eléctrico real español (API REData), donde además existe una rotura estructural real tras el apagón del 28 de abril de 2025.',
    interestingQuestions: [
      '¿Qué productos soportan mejor una subida de precio tras un shock de costes sin desplomar las unidades vendidas?',
      '¿Es posible separar el efecto de un cambio de precio del efecto de las promociones o eventos del calendario?',
      'Al no tener un experimento controlado, ¿cómo cambia la recomendación si mostramos rangos de sensibilidad en vez de una única cifra de elasticidad?',
    ],
  },
  'forecasting-inventario-m5': {
    overview:
      'Construye un pronóstico de demanda diaria por producto y tienda sobre datos de Walmart (M5) y lo conecta con una política real de stock de seguridad y punto de pedido, simulando 12 meses para comparar cuánto se ahorra frente a reglas sencillas de reposición.',
    problemToSolve:
      'Pedir de más inmoviliza dinero en caja y genera mermas (clave en perecederos como cafetería); pedir de menos provoca roturas de stock y ventas perdidas. Como recalca el análisis del documento de ideas, un pronóstico solo vale si cambia cuánto se pide.',
    masterFit:
      'Alinea operaciones y cadena de suministro (A), costes de capital inmovilizado y merma (B) y retail/e-commerce (C). Encaja con el enfoque práctico exigido por la ficha del TFM: no quedarse en una métrica de error (RMSSE), sino traducirla a nivel de servicio (90 %, 95 %, 98 %) y coste total.',
    curiosity:
      'La mayoría de las series del dataset M5 son intermitentes (muchos días con cero ventas). Demostrar honestamente cuándo un método clásico como Croston/TSB o un ingenuo estacional compite con gradient boosting sorprende mucho más ante un tribunal que presumir de redes neuronales.',
    interestingQuestions: [
      '¿En qué productos compensa asumir más stock de seguridad (98 % de servicio) y en cuáles sale más barato tolerar alguna rotura puntual?',
      '¿Qué ocurre con el pronóstico cuando una serie pasa semanas vendiendo cero unidades y de repente hay un pico por evento?',
      '¿Cuánto ahorra mejorar la precisión del modelo frente al salto real que supone optimizar el umbral de reposición?',
    ],
  },
  'digital-twin-pyme': {
    overview:
      'Un «gemelo digital» financiero-operativo de una pyme: un modelo que replica sus ingresos, costes, plazos de cobro y capacidad, y ejecuta miles de escenarios aleatorios (simulación de Monte Carlo) para medir el riesgo de quedarse sin caja o perder margen ante imprevistos.',
    problemToSolve:
      'Las hojas de cálculo tradicionales de las pymes suelen usar un único escenario («todo va según lo previsto») o tres supuestos estáticos. Eso oculta la probabilidad real de sufrir un bache de liquidez si se retrasan cobros y suben costes al mismo tiempo.',
    masterFit:
      'Conecta directamente con la línea de la Plenaria 0 sobre seguimiento presupuestario, KPIs/OKRs y apoyo cuantitativo a la toma de decisiones directivas. Brilla para B (caja, tesorería y riesgo), A (capacidad operativa, tiempos y Excel/Python/BI) y C (elasticidad, margen comercial y rotación).',
    curiosity:
      'Cambia la pregunta típica de negocio: en vez de decir «el beneficio esperado es X», permite responder con rigor «con qué probabilidad la caja cae por debajo de cero en los próximos 6 meses y qué palanca la reduce más».',
    interestingQuestions: [
      '¿Qué variables correlacionadas (retraso de cobro + caída de demanda + subida de costes) generan los peores escenarios de liquidez?',
      '¿Cuánto capital colchón necesita una cafetería o pyme de servicios para soportar el 95 % de los escenarios adversos simulados?',
      '¿Cómo hacer transparente cada supuesto del simulador para que el tribunal no lo perciba como un modelo «inventado» sin ancla empírica?',
    ],
  },
  'mantenimiento-predictivo-ind4': {
    overview:
      'Modelos de aprendizaje automático que predicen cuándo va a fallar una máquina o aparecer un defecto de calidad, combinados con un caso económico que calcula a partir de qué probabilidad de fallo compensa parar y revisar antes de que la máquina se rompa.',
    problemToSolve:
      'Una parada no planificada o una pieza defectuosa enviada al cliente cuesta mucho más que una intervención preventiva, pero revisar demasiado pronto también cuesta dinero. El problema real no es solo predecir fallos, sino elegir el umbral óptimo de intervención.',
    masterFit:
      'Aplica modelos supervisados desbalanceados (PR-AUC, recall y SHAP) y control estadístico de calidad (Cpk), un terreno donde A aporta su experiencia real previa en DMAIC (Cpk de 0,736 a 1,442 con payback de 7,5 meses). B y C sostienen el modelo económico de coste de parada, inversión en sensores y retorno.',
    curiosity:
      'Al cruzar un dataset sintético (AI4I 2020, 10.000 registros y 339 fallos) con datos reales de semiconductores (SECOM, 1.567 filas, 591 variables y solo 104 fallos) y ensayos de la NASA (PCoE), demuestra por qué un modelo espectacular en datos sintéticos se vuelve mucho más humilde ante ruido industrial real.',
    interestingQuestions: [
      '¿Cuántos falsos positivos puede asumir una fábrica antes de que la revisión preventiva salga más cara que la propia avería?',
      '¿En AI4I los árboles de decisión simplemente redescubren reglas físicas ocultas en la simulación? ¿Cómo se explica eso con honestidad?',
      '¿Cómo afecta trabajar con solo 104 fallos reales en SECOM a la estabilidad de las métricas y a la selección de variables?',
    ],
  },
  'precio-electrico-consumo-pyme': {
    overview:
      'Un modelo que predice el precio horario de la electricidad en España a partir de la API oficial de Red Eléctrica (REData) y se acopla a un optimizador matemático (programación lineal) que indica a qué horas encender equipos flexibles para pagar menos.',
    problemToSolve:
      'Una pyme con tarifa indexada (por ejemplo, una cafetería con hornos/tostadoras o un taller con maquinaria) paga muy distinto según la hora del día. Saber el precio de mañana solo sirve si se traduce en un calendario concreto de arranque que respete sus restricciones de trabajo.',
    masterFit:
      'Cumple exactamente el objetivo de la Plenaria 0: pasar de predecir series temporales a prescribir una decisión medible en euros. Es el tema con datos más limpios y fáciles de obtener de todo el catálogo, repartiendo roles entre programación/optimización (A) y economía energética/costes (B y C).',
    curiosity:
      'Permite estudiar un hecho histórico muy reciente y real: la rotura estructural del mercado eléctrico español tras el apagón del 28 de abril de 2025 y la posterior «operación reforzada», que cambió los costes de ajuste del sistema según análisis de FEDEA.',
    interestingQuestions: [
      '¿Cuánto mejora el modelo predictivo respecto a la línea base más simple (el precio de la misma hora de la semana anterior)?',
      '¿Cambió realmente la volatilidad o la forma horaria del precio antes y después del 28 de abril de 2025?',
      'Si el ahorro del optimizador es modesto en un negocio concreto, ¿para qué tipo de pyme o carga flexible sí compensa implantarlo?',
    ],
  },
  'demanda-movilidad-compartida': {
    overview:
      'Analiza el histórico de uso de sistemas públicos de bicicletas o movilidad compartida para predecir cuánta demanda habrá por hora y estación, y proponer un plan de reposición que evite estaciones vacías o llenas sin disparar los costes de transporte.',
    problemToSolve:
      'En cualquier red de movilidad urbana hay horas punta donde unas estaciones se vacían por completo (demanda perdida) y otras se saturan (los usuarios no pueden devolver la bici). Reequilibrar la flota con camiones a destiempo es caro y poco eficiente.',
    masterFit:
      'Encaja en el bloque de series temporales y modelos supervisados orientados a operaciones de la Plenaria 0. Permite a A diseñar la lógica de capacidad y rutas, y a B y C cuantificar el coste operativo de reposición frente a los viajes perdidos y posibles tarifas dinámicas o incentivos al usuario.',
    curiosity:
      'Plantea un sesgo clásico de los datos reales que encanta preguntar a los tribunales: «censura de demanda». Cuando una estación marca cero salidas durante una hora, ¿nadie quería usar bici o simplemente no quedaban bicis disponibles?',
    interestingQuestions: [
      '¿Cómo influyen la lluvia, la temperatura y los festivos de forma distinta en estaciones de trabajo frente a zonas de ocio?',
      '¿Sale más rentable mover bicicletas con furgonetas o dar pequeños incentivos de precio para que el usuario las devuelva donde faltan?',
      '¿Hasta qué punto subestimamos la demanda real cuando una estación se queda vacía?',
    ],
  },
  'inteligencia-clientes-olist': {
    overview:
      'Estudia a los clientes y vendedores del marketplace brasileño Olist (casi 100.000 pedidos y 99.224 reseñas) para segmentarlos por valor y comportamiento (RFM + K-Means), detectar qué dispara las reseñas negativas mediante texto y simular una política de fidelización rentable.',
    problemToSolve:
      'Un marketplace o tienda online necesita distinguir qué clientes vale la pena retener y qué fallos del servicio (retrasos, costes de envío, categoría) destruyen la satisfacción antes de perder reputación o pagar compensaciones innecesarias.',
    masterFit:
      'Es literalmente la materia de Inteligencia de Clientes que imparte el tutor coordinador José Luis Matarranz y combina dos enfoques explícitos de la Plenaria 0: clustering (no supervisado) y minería de texto/NLP como variables de un modelo supervisado. Reúne a C (marketplace y reseñas), B (valor de flujos/retención) y A (logística y plazos).',
    curiosity:
      'El propio dataset esconde una lección de honestidad analítica: en Olist la tasa de recompra es muy baja, lo que obliga a no inflar el valor de vida del cliente (CLV) y a demostrar criterio real poniendo el foco en la satisfacción y los fallos de entrega.',
    interestingQuestions: [
      '¿Qué palabras o quejas en las reseñas en portugués predicen mejor una caída de 5 a 1 estrella incluso antes de mirar el retraso?',
      '¿Compensa económicamente enviar un cupón preventivo a un pedido con alto riesgo de mala reseña si casi nadie recompra?',
      '¿Cómo difieren los segmentos de vendedores problemáticos frente a los de mayor satisfacción?',
    ],
  },
  'prevision-precios-cafe': {
    overview:
      'Un estudio de series temporales y volatilidad sobre los precios históricos del café como materia prima, diseñado para ayudar a una pequeña cafetería o tostador a decidir cuándo comprar o cómo proteger su margen ante subidas de precio.',
    problemToSolve:
      'Para una cafetería, el coste del grano es uno de los insumos clave y su precio internacional fluctúa con fuerza. Comprar sin estrategia ni cobertura expone el margen de cada taza a sacudidas inesperadas del mercado.',
    masterFit:
      'Alineado con predicción de series temporales, análisis de costes y simulación económica de decisiones (Plenaria 0). Conecta especialmente con el proyecto de cafetería de B, además de aportar a C visión de pricing/traslado a carta y a A el diseño riguroso de backtesting temporal.',
    curiosity:
      'En materias primas agrícolas muy líquidas, vencer a un pronóstico ingenuo (el llamado «paseo aleatorio») es notoriamente difícil. Reconocerlo y demostrar qué aporta la gestión del riesgo de aprovisionamiento (bandas, escenarios y alertas) da muchísima credibilidad ante un tribunal económico.',
    interestingQuestions: [
      '¿Supera un modelo avanzado (ARIMA, SARIMAX o gradient boosting) al pronóstico simple de «mañana costará igual que hoy» en horizontes de 1 a 3 meses?',
      '¿Qué parte de una subida del grano verde se traslada realmente al coste de una taza vendida en barra (entre alquiler, luz y personal)?',
      '¿Qué peso real tiene el tipo de cambio EUR/USD en la factura final de una cafetería europea?',
    ],
  },
  'fraude-ulb-clustering': {
    overview:
      'Analiza transacciones reales con tarjeta altamente desbalanceadas (dataset ULB) combinando técnicas no supervisadas de detección de anomalías y modelos supervisados, con el objetivo de priorizar qué operaciones debe revisar manualmente un equipo de fraude.',
    problemToSolve:
      'El fraude real representa una fracción diminuta de los pagos, pero genera pérdidas directas y fricción si se bloquean compras legítimas. Un equipo humano no puede revisar todo: necesita ordenar las alertas para capturar el máximo fraude con el menor número de falsas alarmas.',
    masterFit:
      'Combina técnicas supervisadas y no supervisadas (Plenaria 0) y se apoya directamente en la experiencia previa de B en banca y fraude. Permite además marcar una mejora clara frente a un TFM de 2025 de UNIE sobre fraude (Sparkov sintético, K-Means k=8 sin optimizar pesos y sin cálculo real de ROI).',
    curiosity:
      'En el dataset de referencia ULB los datos solo cubren 48 horas y las variables V1–V28 están ocultas tras una transformación PCA por privacidad. Eso obliga a explicar algo crucial: una métrica técnica alta sirve poco si no puedes justificar a un auditor o cliente por qué se bloqueó su tarjeta.',
    interestingQuestions: [
      '¿Por qué el acierto global (accuracy) engaña por completo cuando el fraude es menos del 1 % y por qué importan más PR-AUC y la curva de captura?',
      '¿Cuánto mejora la rentabilidad neta al optimizar el umbral de revisión asignando un coste distinto a un fraude perdido frente a un falso positivo?',
      '¿Cómo superar las dos debilidades visibles del TFM de fraude de 2025 (datos sintéticos y pesos arbitrarios 0,7/0,3 sin análisis económico)?',
    ],
  },
  'auditoria-ai-act-scoring': {
    overview:
      'Una auditoría cuantitativa y de negocio sobre modelos de scoring crediticio: mide no solo si predicen bien los impagos, sino también si tratan de forma desigual a distintos colectivos (equidad), cuánto cuesta en euros reducir ese sesgo y qué exige el Reglamento Europeo de IA (AI Act).',
    problemToSolve:
      'El AI Act clasifica el scoring crediticio como sistema de «alto riesgo». Un banco o fintech ya no puede limitarse a maximizar el AUC: necesita demostrar explicabilidad, control de sesgos y un equilibrio transparente entre riesgo financiero, coste de exclusión y cumplimiento normativo.',
    masterFit:
      'Evoluciona directamente el tema «modelo de scoring financiero basado en analítica predictiva» de la Plenaria 0 hacia un enfoque de gobernanza y negocio poco habitual entre TFMs de máster. Une el rigor financiero y regulatorio (B), la comparativa de modelos y métricas (A) y el impacto comercial en tasas de aprobación (C).',
    curiosity:
      'Plantea un dilema cuantitativo fascinante y real: corregir una brecha de aprobación injusta entre grupos casi siempre tiene un precio en precisión o beneficio esperado. Medir esa «frontera de compromiso» en dinero convierte la ética en una decisión económica auditable.',
    interestingQuestions: [
      '¿Qué ocurre con la disparidad hacia «trabajador extranjero», sexo o estado civil en German Credit si eliminamos las variables protegidas (efecto proxy)?',
      '¿Cuánto coste económico supone pasar de una política puramente maximizadora de beneficio a una que cumpla un criterio de equidad (p. ej. igualdad de oportunidades)?',
      '¿Cómo usar una matriz de costes asimétrica (5:1 en German Credit: conceder mal cuesta 5 veces más que rechazar bien) para elegir el punto de corte?',
    ],
  },
  'scoring-impago-uci': {
    overview:
      'Construye una tarjeta de puntuación (scorecard) clásica y totalmente explicable de riesgo de impago (usando agrupación, WoE, IV y regresión logística) y la enfrenta cara a cara con modelos más complejos (gradient boosting + SHAP), evaluada con umbral de coste y auditoría de equidad.',
    problemToSolve:
      'Las entidades financieras y microfinancieras pierden dinero tanto si aprueban a quien no paga como si rechazan a un buen cliente. Además, ante el regulador y el propio solicitante deben explicar de forma comprensible por qué se deniega una operación.',
    masterFit:
      'Alineado de lleno con la primera sugerencia de la Plenaria 0 (scoring financiero predictivo) y la especialización financiera del máster. A diferencia del TFM de 2025 sobre fraude con tarjeta (Sparkov), aquí el foco es el riesgo de impago, con fuerte aportación de B (ex-banca) y claridad metodológica para los tres miembros.',
    curiosity:
      'En riesgo de crédito suele haber una sorpresa para quienes empiezan en ciencia de datos: una scorecard lineal bien construida no siempre pierde por mucho frente a un algoritmo complejo, pero es infinitamente más fácil de auditar, recalibrar y defender en 10 minutos.',
    interestingQuestions: [
      '¿Compensa la posible mejora de AUC/KS de gradient boosting frente a la simplicidad y transparencia de una scorecard logística con WoE/IV?',
      '¿Qué cambia en la decisión final cuando pasamos de un umbral por defecto de 0,50 al corte óptimo con la matriz de costes 5:1 de German Credit?',
      '¿Cómo validar si el método funciona igual de bien al trasladarlo de un dataset pequeño de 1994 (1.000 filas) a un segundo dataset de crédito más amplio?',
    ],
  },
  'nlp-opiniones-yelp': {
    overview:
      'Usa técnicas de procesamiento del lenguaje natural (NLP) sobre reseñas reales de restaurantes o negocios en Yelp para detectar qué temas concretos (tiempo de espera, trato, precio, ruido, limpieza) hacen subir o bajar las estrellas y priorizar mejoras operativas.',
    problemToSolve:
      'Las valoraciones numéricas (una media de 3,8 estrellas) dicen muy poco por sí solas. El gerente de un local o cadena no sabe si pierde clientes por lentitud en barra, por precios o por calidad, y leer miles de reseñas a mano es inviable.',
    masterFit:
      'Responde directamente a la sugerencia de la Plenaria 0 sobre «text mining y NLP: usar variables de texto como variables independientes de un modelo supervisado». Resulta muy intuitivo para una defensa de 10 minutos y aporta aprendizajes prácticos para un negocio de hostelería/cafetería (B), gestión de operaciones y tiempos (A) y reputación/conversión (C).',
    curiosity:
      'El tono escrito suele traicionar a la nota numérica: existen reseñas de 4 estrellas con quejas críticas escondidas («todo bien, pero tardaron 40 minutos») y reseñas de 1 estrella motivadas por un único incidente puntual en horas punta.',
    interestingQuestions: [
      '¿Cuánto mejora la predicción de satisfacción al añadir variables extraídas del texto frente a usar solo metadatos del local?',
      '¿Qué diferencias de quejas aparecen entre negocios que mantienen buena nota y los que caen en picado tras cambiar de precio o horario?',
      '¿Cómo evitar sesgos del lenguaje (ironía, exageración o idioma) al transformar texto libre en indicadores accionables?',
    ],
  },
  'radar-exportacion-datacomex': {
    overview:
      'Un índice (score) construido con datos oficiales de comercio exterior (DataComex y WITS del Banco Mundial) que ordena qué países y productos ofrecen mejor oportunidad de exportación para una pyme española, validado comprobando qué pasó en los años siguientes.',
    problemToSolve:
      'Cuando una pyme decide internacionalizarse suele elegir país por contactos personales o intuición, sin cruzar de forma sistemática tamaño de mercado, crecimiento, aranceles, concentración de proveedores ni cuota española ya existente.',
    masterFit:
      'Es la #2 del ranking del PDF de 10 ideas (25/30). Une el clásico modelo de gravedad del comercio internacional —muy atractivo para los dos economistas (B y C)— con un pipeline de datos, clustering y prototipo en Power BI/Streamlit liderado por A. Además permite un piloto opcional con Marruecos (España representó el 22,5 % de sus exportaciones en 2023) usando datos en francés del Office des Changes.',
    curiosity:
      'No se limita a hacer un ranking bonito: permite hacer backtesting real (calcular qué mercados recomendaba el radar hasta 2021 y comprobar si realmente crecieron más en los años siguientes cerrando en 2024, porque 2025–2026 son datos provisionales).',
    interestingQuestions: [
      '¿Qué ocurre con el modelo si no excluimos Ceuta y Melilla (que tienen régimen aduanero propio) o si no armonizamos bien los códigos TARIC?',
      '¿Coinciden los mercados «con más brecha» según el modelo de gravedad con los que realmente crecieron más tras 2021?',
      '¿Cómo diseñar un rango manejable (p. ej. 15–20 capítulos y 15 países) para no ahogarse en la limpieza aduanera dentro de 133 horas autónomas?',
    ],
  },
  'pricing-airbnb-madrid': {
    overview:
      'Un estudio econométrico y simulador de ingresos que estima cuánto cae la probabilidad de reserva cuando sube el precio de un alojamiento turístico en Madrid (elasticidad) y compara un precio fijo frente a reglas simples y un precio dinámico sugerido.',
    problemToSolve:
      'Un anfitrión o pequeño gestor con pocos pisos suele fijar precios mirando por encima a los vecinos. En un mercado tan grande (unos 19.000 alojamientos activos, 71 % de ocupación y 160 $ de tarifa media según AirDNA en octubre de 2026), dejar el precio fijo supone perder ingresos en picos o quedarse vacío en fechas flojas.',
    masterFit:
      'Encaja directamente con la línea de la Plenaria 0 sobre «análisis de elasticidad de precios y simulación de estrategias de pricing dinámico». Para C (perfil Amazon/e-commerce) el pricing dinámico es diario; para B refuerza la lógica de fijación de precios; y para A aporta un reto limpio de ingeniería de datos (procesar ficheros grandes con DuckDB o Polars).',
    curiosity:
      'El dataset público Inside Airbnb no registra reservas reales, solo si una fecha está libre o bloqueada (`calendar.csv.gz`). La forma ingeniosa de aproximar reservas consiste en comparar dos capturas consecutivas del mismo día —algo que también exige honestidad total ante el tribunal, porque un anfitrión puede bloquear fechas por uso personal.',
    interestingQuestions: [
      '¿Cuánto difiere la sensibilidad al precio entre barrios céntricos, zonas residenciales y tipos de alojamiento?',
      '¿Cómo afecta la diferencia entre «fecha no disponible» y «reserva confirmada» al sesgo de la elasticidad estimada?',
      'Si la relación no es estrictamente causal, ¿cómo presentar rangos de ingreso esperado en la simulación de un año en vez de prometer un porcentaje exacto?',
    ],
  },
  'radar-competencias-empleo': {
    overview:
      'Extrae mediante minería de texto miles de ofertas de empleo de datos en España (vía API de Adzuna) y las cruza con el diccionario europeo oficial ESCO (~13.960 competencias en la versión 1.2.1) para medir qué habilidades se piden más, cuánto se pagan y dónde faltan en el máster.',
    problemToSolve:
      'Estudiantes, escuelas y empresas de formación toman decisiones sobre qué aprender o qué salarios ofrecer con información dispersa y opiniones informales. Falta un índice transparente de demanda y prima salarial por competencia y provincia.',
    masterFit:
      'Recoge explícitamente la línea de minería de texto y NLP citada en la Plenaria 0. Aporta economía laboral para B y C, experiencia real de captura/APIs para A, y una utilidad directa e inmediata para el propio grupo durante su búsqueda de empleo al terminar el máster.',
    curiosity:
      'Cruzar la demanda real del mercado español con el propio temario del Máster en Analítica de Negocio produce una conclusión concreta y llamativa que cualquier tribunal escucha con atención.',
    interestingQuestions: [
      '¿Qué combinaciones de herramientas (p. ej. SQL + Power BI + Python) aparecen juntas con más frecuencia y qué prima salarial muestran cuando la oferta publica sueldo?',
      '¿Cómo gestionar que la API gratuita de Adzuna (~1.000 llamadas/mes) no guarde histórico de textos y exija empezar a capturar 6–8 semanas antes?',
      'Si pocas ofertas incluyen salario anunciado, ¿cómo evitar conclusiones débiles apoyándose en índices de demanda y co-ocurrencia?',
    ],
  },
  'scouting-futbol-transfermarkt': {
    overview:
      'Un modelo de valoración de activos aplicado al fútbol profesional: estima cuánto «debería» valer un jugador según su edad, posición, liga y rendimiento (usando `transfermarkt-datasets` y opcionalmente StatsBomb Open Data), y detecta jugadores cuyo valor listado está por debajo de lo que predice el modelo.',
    problemToSolve:
      'Un club mediano o una agencia no puede competir a golpe de talonario con los grandes equipos. Identificar talento infravalorado con rigor cuantitativo —y validar si realmente se revaloriza— es un problema clásico de valoración de activos bajo incertidumbre.',
    masterFit:
      'Aplica regresión, gradient boosting, SHAP y backtesting a un caso de negocio comprensible para cualquier persona. Aunque es el tema más ameno para motivarse durante 150 horas, exige presentarlo con mentalidad de inversión, riesgo y retorno (cartera de activos) para que el tribunal no lo vea como un simple análisis de aficionados.',
    curiosity:
      'Las valoraciones de Transfermarkt no son precios reales de mercado, sino estimaciones de una comunidad de usuarios. Contrastar esas tasaciones comunitarias frente a los 87.000 traspasos reales incluidos en la base de datos revela sesgos muy curiosos por edad, liga o fama.',
    interestingQuestions: [
      '¿Los jugadores marcados como infravalorados en la temporada t realmente subieron más de valor o se traspasaron mejor en t+1 que una selección aleatoria?',
      '¿Cuánto pesan variables «no deportivas» (edad, duración de contrato, liga de origen) frente a goles, asistencias o minutos en la valoración?',
      '¿Cómo defender el ángulo empresarial ante un tribunal económico (coste frente a un equipo de ojeadores tradicional y retorno de una cartera de 10 fichajes)?',
    ],
  },
};

export function enrichIdeaWithDossier(idea: IdeaItem): IdeaItem {
  const dossier = IDEA_DOSSIERS[idea.id];
  if (!dossier) return idea;
  return {
    ...idea,
    overview: idea.overview && idea.overview.trim() ? idea.overview : dossier.overview,
    problemToSolve:
      idea.problemToSolve && idea.problemToSolve.trim()
        ? idea.problemToSolve
        : dossier.problemToSolve,
    masterFit: idea.masterFit && idea.masterFit.trim() ? idea.masterFit : dossier.masterFit,
    curiosity: idea.curiosity && idea.curiosity.trim() ? idea.curiosity : dossier.curiosity,
    interestingQuestions:
      idea.interestingQuestions && idea.interestingQuestions.length > 0
        ? idea.interestingQuestions
        : dossier.interestingQuestions,
  };
}
