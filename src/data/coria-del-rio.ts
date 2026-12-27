/**
 * Reportaje /cultura/coria-del-rio-japon: fotos, fechas, cifras y enlaces. El texto corrido vive en el MDX.
 *
 * CIFRAS: 565 (Coria) y 1.956 (España) son del INE a 1 de enero de 2025. No presentarlas como cifra actual sin
 * volver a consultar el INE; si cambian, revisar también el MDX (entradilla, intro y descripción).
 * EVENTOS: al anunciarse las fechas de 2027, rellenar `fecha2027` y su `fuente`, y retocar el texto de «Cuatro momentos para ir».
 */
export const INE = { coria: 565, espana: 1956 } as const;

const D = "/images/coria-del-rio/";
const COMMONS = "https://commons.wikimedia.org/wiki/File:";
const BY_SA_4 = { nombre: "CC BY-SA 4.0", url: "https://creativecommons.org/licenses/by-sa/4.0/deed.es" };
const BY_SA_3 = { nombre: "CC BY-SA 3.0", url: "https://creativecommons.org/licenses/by-sa/3.0/deed.es" };

/** Fotos de Wikimedia Commons, recortadas. Llevan siempre autor, licencia y año a la vista. */
export const FOTOS_CORIA = {
  monumento: {
    src: `${D}hero-monumento-rio.jpg`, w: 1600, h: 900,
    alt: "Un torii rojo y la estatua de Hasekura Tsunenaga, de espaldas, mirando al Guadalquivir en Coria del Río",
    autor: "CarlosVdeHabsburgo", origen: `${COMMONS}Monumento_a_Hasekura_Tsunenaga_1.JPG`, licencia: BY_SA_4,
  },
  cerezo: {
    src: `${D}cerezo-naruhito.jpg`, w: 909, h: 1212,
    alt: "El cerezo joven plantado por Naruhito, con la estatua de Hasekura y el torii detrás",
    autor: "CarlosVdeHabsburgo", origen: `${COMMONS}Monumento_a_Hasekura_Tsunenaga_5.jpg`, licencia: BY_SA_4,
  },
  estatua: {
    src: `${D}estatua-hasekura.jpg`, w: 645, h: 860,
    alt: "La estatua de bronce de Hasekura Tsunenaga, con kimono y sable, sobre su pedestal",
    autor: "Yifricc", origen: `${COMMONS}Arco_Torii_y_estatua_de_Hasekura_Tsunenaga.jpg`, licencia: BY_SA_3,
  },
} as const;

export type FotoCoria = keyof typeof FOTOS_CORIA;

/** Dominio público (Rijksmuseum). */
export const GRABADO = {
  src: `${D}grabado-1615.jpg`, w: 973, h: 1600,
  alt: "Grabado de 1615: Hasekura Tsunenaga de cuerpo entero, con dos sables, un rosario y una carta en la mano",
  origen: `${COMMONS}Hasekura_Tsunenaga_Portrait_by_Raphael_Sadeler_II_1615.png`,
} as const;

export const FICHA = [
  { que: "En Coria del Río", valor: "565 personas", nota: "Se apellidan Japón. INE, 1/1/2025" },
  { que: "En toda España", valor: "1.956 personas", nota: "INE, 1/1/2025" },
  { que: "La embajada pasa por aquí", valor: "Octubre de 1614", nota: "Camino de Sevilla" },
  { que: "Dónde", valor: "Junto al Guadalquivir", nota: "A 11 km de Sevilla" },
];

export const INDICE = [
  { id: "viaje", texto: "El viaje, en el mapa" },
  { id: "parada", texto: "Por qué pararon en Coria" },
  { id: "apellido", texto: "El apellido, en los papeles" },
  { id: "descendientes", texto: "¿Son descendientes?" },
  { id: "cuantos", texto: "Cuántas personas lo llevan" },
  { id: "citas", texto: "Cuándo ir" },
  { id: "llegar", texto: "Cómo llegar desde Sevilla" },
  { id: "ver", texto: "Qué ver" },
];

/** `barco`: nombre del barco, que va en cursiva dentro del texto. */
export const CRONOLOGIA: { ano: string; hechos: { cuando: string; que: string; barco?: string }[] }[] = [
  {
    ano: "1613",
    hechos: [
      { cuando: "28 de octubre", que: "Zarpa el {barco}, un barco de 500 toneladas construido para el viaje. A bordo van unos 150 japoneses, tres franciscanos y un grupo de españoles.", barco: "San Juan Bautista" },
    ],
  },
  {
    ano: "1614",
    hechos: [
      { cuando: "Finales de enero", que: "Acapulco. La mayoría de los japoneses se queda en México." },
      { cuando: "Junio", que: "Unos treinta siguen a Europa desde Veracruz." },
      { cuando: "5 de octubre", que: "Sanlúcar de Barrameda. De ahí, en galera, a Coria." },
      { cuando: "21 o 23 de octubre", que: "Entran en Sevilla por Triana. Las fuentes no coinciden en el día." },
      { cuando: "27 de octubre", que: "El Cabildo de Sevilla los recibe en audiencia oficial." },
      { cuando: "20 de diciembre", que: "Madrid." },
    ],
  },
  {
    ano: "1615",
    hechos: [
      { cuando: "30 de enero", que: "Audiencia con Felipe III." },
      { cuando: "17 de febrero", que: "Hasekura se bautiza en las Descalzas Reales, delante del rey." },
      { cuando: "3 de noviembre", que: "El papa Pablo V los recibe en Roma." },
    ],
  },
  {
    ano: "1617-1620",
    hechos: [
      { cuando: "Julio de 1617", que: "Hasekura y Sotelo dejan Sevilla con otros cinco japoneses." },
      { cuando: "Julio de 1618", que: "Manila." },
      { cuando: "Agosto de 1620", que: "Llega a Sendai, casi siete años después de salir." },
    ],
  },
  {
    ano: "2013",
    hechos: [
      { cuando: "14 de junio", que: "El príncipe Naruhito planta un cerezo en Coria." },
      { cuando: "Ese mismo año", que: "La UNESCO inscribe los documentos de la embajada en la Memoria del Mundo." },
    ],
  },
];

/** Personas documentadas con el apellido. No es un árbol genealógico. */
export const PAPELES: { ano: string; nombre: string; segundo?: string; acto: string }[] = [
  { ano: "1630", nombre: "Bartolomé Rodríguez", acto: "Hace testamento en Coria." },
  { ano: "1648", nombre: "Bartolomé Martín", acto: "Se compromete a pagar veinte ducados por una yegua." },
  { ano: "1702", nombre: "Andrés", acto: "Avala a su hermano Antonio, que arrienda la renta de la barca del puerto." },
  { ano: "1704", nombre: "Antonio", acto: "Hace testamento, un 14 de enero." },
  { ano: "2026", nombre: "José", segundo: "Sevilla", acto: "Es cónsul honorario de Japón en Sevilla." },
];

const AYTO = "https://www.coriadelrio.es/es";

export const CITAS: { epoca: string; nombre: string; texto: string; fecha2026: string; fecha2027?: string; fuente: { nombre: string; url: string } }[] = [
  {
    epoca: "Primavera",
    nombre: "Hanami",
    texto: "El paseo de los cerezos acoge talleres y actividades para todos los públicos. Se celebra desde 2015.",
    fecha2026: "15 de abril",
    fuente: { nombre: "Asociación Hasekura", url: "https://www.asociacionhasekura.org/hanami-2026-en-coria-del-rio/" },
  },
  {
    epoca: "Verano",
    nombre: "El Viaje del Samurái",
    texto: "Ruta nocturna con entrada: paseo en barcaza por el río, visita al monumento, a la ermita y al centro, y degustación.",
    fecha2026: "3, 10 y 17 de julio; 7 y 14 de agosto, a las 20:45",
    fuente: { nombre: "Ayuntamiento de Coria del Río", url: `${AYTO}/turismo/noticias/Coria-del-Rio-revive-su-historico-vinculo-con-Japon-con-una-nueva-edicion-de-El-Viaje-del-Samurai/` },
  },
  {
    epoca: "Agosto",
    nombre: "Tōrō Nagashi",
    texto: "Al caer la noche, los farolillos se dejan en el Guadalquivir en recuerdo de los que ya no están. En 2026 se podían comprar allí mismo.",
    fecha2026: "15 de agosto, a las 20:30",
    fuente: { nombre: "Ayuntamiento de Coria del Río", url: `${AYTO}/actualidad/noticias/Las-linternas-flotantes-volveran-al-Guadalquivir-con-la-Ceremonia-Toro-Nagashi-de-Coria-del-Rio-00001/` },
  },
  {
    epoca: "Otoño",
    nombre: "Semana de Cultura Japonesa",
    texto: "Haikus, danza Bon Odori y conciertos de shamisen, y también manga, anime y concurso de cosplay.",
    fecha2026: "Del 19 al 24 de octubre",
    fuente: { nombre: "Turismo de la Provincia de Sevilla", url: "https://www.turismosevilla.org/es/eventos-y-fiestas/xix-semana-de-cultura-japonesa" },
  },
];

export const LLEGAR = [
  { que: "Autobús M-140", detalle: "Sale del Paseo de las Delicias y circula todos los días. Para también en el metro de San Juan Bajo. Es una línea del Consorcio de Transporte y deja cerca del monumento." },
  { que: "Dónde bajar", detalle: "Avenida de Andalucía, parada Mercado de Abastos. El monumento queda a unos 250 metros en línea recta, hacia el río." },
  { que: "Desde Plaza de Armas", detalle: "La M-141, de lunes a viernes laborables, y la M-142, de lunes a sábado, salvo festivos. Las dos paran más lejos del paseo." },
  { que: "En coche", detalle: "Son 11 kilómetros desde la capital, según el Ayuntamiento." },
];

export const LLEGAR_ENLACES = [
  { texto: "Horarios de todas las líneas (Consorcio)", href: "https://ctas.es/noticias/Horarios-Invierno2026-27" },
  { texto: "Horario y paradas de la M-140 (PDF)", href: "https://ctas.es/sites/default/files/2026-12/linea140.pdf" },
  { texto: "Abrir el Paseo Carlos de Mesa en el mapa", href: "https://www.google.com/maps/search/?api=1&query=Paseo+Carlos+de+Mesa%2C+Coria+del+R%C3%ADo%2C+Sevilla" },
  { texto: "Situación y transporte (Ayuntamiento)", href: `${AYTO}/municipio/situacion-y-transporte/` },
];

export const VER = [
  { que: "Paseo Carlos de Mesa", detalle: "El monumento a Hasekura, el torii y los cerezos, a la orilla del río. Si solo vas a ver una cosa, que sea esta." },
  { que: "Santa María de la Estrella", detalle: "La parroquia más antigua del pueblo, gótico-mudéjar. Pregunta antes el horario de visitas en la oficina de turismo." },
  { que: "Ermita de San Juan Bautista", detalle: "En lo alto del cerro, con el Guadalquivir debajo. Hay que reservar." },
  { que: "El embarcadero", detalle: "En la calle Martínez de León. Aquí se entiende que lo que subía a Sevilla por el río pasaba antes por delante de Coria." },
  { que: "Oficina de turismo", detalle: "Calle Cervantes, 69. Allí tienen la ruta de Hasekura actualizada." },
];

export const FUENTES = [
  { texto: "«La misión Keicho (1613-1620)», Marcos Fernández Gómez, Studia Historica", href: "https://revistas.usal.es/index.php/Studia_Historica/article/download/4832/4847/0" },
  { texto: "Carta de Hasekura a Sevilla, 1614 (PARES)", href: "https://pares.cultura.gob.es/ParesBusquedas20/catalogo/description/7255346" },
  { texto: "El apellido Japón (Archivo Histórico Provincial de Sevilla)", href: "https://www.juntadeandalucia.es/cultura/archivos_html/sites/default/contenidos/archivos/ahpsevilla/documentos/Apellido_Japxn2.pdf" },
  { texto: "Apellidos por municipio, a 1 de enero de 2025 (INE)", href: "https://www.ine.es/apellidos/formGeneralresult.do?vista=5" },
  { texto: "Apellidos en toda España, a 1 de enero de 2025 (INE, Excel de 15 MB)", href: "https://www.ine.es/daco/daco42/nombyapel/apellidos_frecuencia.xls" },
  { texto: "Informe del estudio de ADN, 2017 (KAKEN, en japonés)", href: "https://kaken.nii.ac.jp/file/KAKENHI-PROJECT-24405017/24405017seika.pdf" },
  { texto: "Documentos de la embajada Keichō (UNESCO, en francés)", href: "https://www.unesco.org/fr/memory-world/materials-related-keicho-era-mission-europe-japan-and-spain" },
  { texto: "Tōrō Nagashi de 2026 (Embajada de Japón)", href: "https://www.es.emb-japan.go.jp/itpr_ja/11_000001_01519.html" },
  { texto: "Qué visitar en Coria (Ayuntamiento)", href: `${AYTO}/turismo/que-visitar/` },
];

/** Cómo llegar a las dos cifras del INE (los enlaces abren un buscador y un Excel, no el dato). */
export const CONSULTA_INE =
  "Cómo consultar las cifras del INE: en el buscador, en «Apellidos por municipio de residencia», marca Coria del Río y escribe JAPON, sin tilde. Salen 301 personas de primer apellido, 270 de segundo y 6 con los dos: 565 en total. En el Excel, JAPON está en la primera hoja: 973, 993 y 10, que son 1.956. Todo a 1 de enero de 2025.";

/** Guías del «Sigue leyendo» (pilar/slug). */
export const SIGUE = [
  ["cultura", "festivales-de-japon"],
  ["logistica", "sakura-japon"],
  ["destinos", "seki"],
] as const;
