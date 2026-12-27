import type { ReactNode } from "react";
import { crearMapa, EUROPA, IDA, LUGAR, VUELTA, type Mapa } from "@/components/coria/mapa";

const MUNDO = crearMapa(108, 382, 3, 60, 1440);
const PACIFICO = crearMapa(110, 272, -2, 58, 720);
const ATLANTICO = crearMapa(250, 382, 6, 58, 720);
const MEDITERRANEO = crearMapa(342.5, 379, 33.5, 48, 720);

export function Trama({ id, paso, radio, color }: { id: string; paso: number; radio: number; color: string }) {
  return (
    <pattern id={id} width={paso} height={paso} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <circle cx={paso / 2} cy={paso / 2} r={radio} fill={color} />
    </pattern>
  );
}

function Dibujo({ mapa, id, ida, vuelta, fina = false }: { mapa: Mapa; id: string; ida: string; vuelta?: string; fina?: boolean }) {
  return (
    <svg viewBox={`0 0 ${mapa.ancho} ${mapa.alto}`} width={mapa.ancho} height={mapa.alto} aria-hidden="true">
      <defs><Trama id={id} paso={fina ? 6 : 11} radio={fina ? 1.75 : 3.2} color="#8a8378" /></defs>
      <path d={mapa.tierra} fill={`url(#${id})`} stroke="#56524c" strokeWidth="1" strokeLinejoin="round" />
      {vuelta && <path className="cor-vuelta" d={vuelta} />}
      <path className="cor-ida" d={ida} />
    </svg>
  );
}

type Lado = "arribaizq" | "arriba" | "alto" | "abajo" | "abajoder" | "izq" | "der" | "pegado" | "alza" | "linea";

function Escala({ mapa, lugar, n, nombre, lado, paso, children }: {
  mapa: Mapa;
  lugar: keyof typeof LUGAR;
  n?: string;
  nombre: string;
  lado: Lado;
  /** Ciudad de paso: sin número y con marca pequeña. */
  paso?: boolean;
  children?: ReactNode;
}) {
  return (
    <li className={`cor-pt cor-${lado}${paso ? " cor-paso" : ""}`} style={mapa.posicion(LUGAR[lugar])}>
      <i />
      <span>{n && <b>{n}</b>}{nombre}{children && <small>{children}</small>}</span>
    </li>
  );
}

const VIAJE = "Mapa del viaje: de Sendai a Acapulco por el Pacífico, por tierra hasta Veracruz, por el Atlántico a Sanlúcar de Barrameda, y regreso por México y Manila hasta Sendai";

/** Un mapa apaisado en escritorio y dos (Pacífico y Atlántico) en móvil, para que las etiquetas se lean. */
export function MapaViaje() {
  return (
    <>
      <div className="cor-mapa cor-solo-pc" role="img" aria-label={VIAJE}>
        <Dibujo mapa={MUNDO} id="cor-tr-m" ida={MUNDO.ruta(IDA)} vuelta={MUNDO.ruta(VUELTA)} fina />
        <ul>
          <Escala mapa={MUNDO} lugar="sendai" n="1 y 9" nombre="Sendai" lado="arribaizq">De octubre de 1613<br />a agosto de 1620</Escala>
          <Escala mapa={MUNDO} lugar="acapulco" n="2" nombre="Acapulco" lado="abajo">Finales de enero de 1614</Escala>
          <Escala mapa={MUNDO} lugar="veracruz" n="3" nombre="Veracruz" lado="alto">Junio de 1614</Escala>
          <Escala mapa={MUNDO} lugar="sanlucar" n="4" nombre="Sanlúcar" lado="arribaizq">5 de octubre de 1614</Escala>
          <Escala mapa={MUNDO} lugar="manila" n="8" nombre="Manila" lado="abajoder">Julio de 1618</Escala>
        </ul>
      </div>
      <div className="cor-solo-movil cor-mapas" role="img" aria-label={VIAJE}>
        <div className="cor-mapa">
          <Dibujo mapa={PACIFICO} id="cor-tr-p" ida={PACIFICO.ruta(IDA)} vuelta={PACIFICO.ruta(VUELTA)} />
          <ul>
            <Escala mapa={PACIFICO} lugar="sendai" n="1 y 9" nombre="Sendai" lado="pegado">De 1613 a 1620</Escala>
            <Escala mapa={PACIFICO} lugar="acapulco" n="2" nombre="Acapulco" lado="linea">Enero de 1614</Escala>
            <Escala mapa={PACIFICO} lugar="manila" n="8" nombre="Manila" lado="alza">Julio de 1618</Escala>
          </ul>
        </div>
        <div className="cor-mapa">
          <Dibujo mapa={ATLANTICO} id="cor-tr-a" ida={ATLANTICO.ruta(IDA)} vuelta={ATLANTICO.ruta(VUELTA)} />
          <ul>
            <Escala mapa={ATLANTICO} lugar="veracruz" n="3" nombre="Veracruz" lado="alto">Junio de 1614</Escala>
            <Escala mapa={ATLANTICO} lugar="sanlucar" n="4" nombre="Sanlúcar" lado="arribaizq">5 de octubre de 1614</Escala>
          </ul>
        </div>
      </div>
    </>
  );
}

export function MapaEuropa() {
  return (
    <div className="cor-mapa" role="img" aria-label="Mapa de la etapa europea: Sanlúcar, Coria y Sevilla, Madrid, Barcelona, Génova y Roma">
      <Dibujo mapa={MEDITERRANEO} id="cor-tr-e" ida={MEDITERRANEO.ruta(EUROPA)} />
      <ul>
        <Escala mapa={MEDITERRANEO} lugar="sanlucar" n="4" nombre="Sanlúcar" lado="izq" />
        <Escala mapa={MEDITERRANEO} lugar="sevilla" n="5" nombre="Coria y Sevilla" lado="der" />
        <Escala mapa={MEDITERRANEO} lugar="madrid" n="6" nombre="Madrid" lado="izq" />
        <Escala mapa={MEDITERRANEO} lugar="barcelona" nombre="Barcelona" lado="abajo" paso />
        <Escala mapa={MEDITERRANEO} lugar="genova" nombre="Génova" lado="arriba" paso />
        <Escala mapa={MEDITERRANEO} lugar="roma" n="7" nombre="Roma" lado="abajo" />
      </ul>
    </div>
  );
}

const RIO = "M250 20 C236 70 214 92 206 130 C198 172 158 190 162 226 C166 262 214 276 206 330 C198 392 262 404 250 462 C240 512 160 500 150 556 C142 600 104 616 96 668 C90 706 60 716 40 750";
const GALERA = "M40 750 C60 716 90 706 96 668 C104 616 142 600 150 556 C160 500 240 512 250 462 C262 404 198 392 206 330 C214 276 166 262 162 226";

/** Esquema del Guadalquivir entre Sanlúcar y Sevilla, sin escala. */
export function EsquemaRio() {
  return (
    <figure className="cor-rio">
      <div className="cor-rio-in">
        <svg viewBox="0 0 420 760" width="420" height="760" aria-hidden="true">
          <defs><Trama id="cor-tr-r" paso={7} radio={2} color="#8c8c8c" /></defs>
          <path d={RIO} fill="none" stroke="#ededed" strokeWidth="46" />
          <path d={RIO} fill="none" stroke="url(#cor-tr-r)" strokeWidth="46" />
          <path className="cor-galera" d={GALERA} />
        </svg>
        <ul>
          <li style={{ left: "59.5%", top: "4%" }}><b>Sevilla</b><span>Entran el 21 o el 23. El Cabildo los recibe el 27 de octubre</span></li>
          <li className="cor-aqui" style={{ left: "38.6%", top: "29.7%" }}><b>Coria del Río</b><span>Esperan aquí unos días</span></li>
          <li style={{ left: "9.5%", top: "98.7%" }}><b>Sanlúcar</b><span>5 de octubre de 1614</span></li>
        </ul>
      </div>
      <figcaption className="rep-credito">Esquema propio del Guadalquivir, sin escala.</figcaption>
    </figure>
  );
}
