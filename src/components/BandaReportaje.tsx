import Image from "next/image";
import Link from "next/link";
import { HastaFecha } from "@/components/HastaFecha";
import { FOTOGRAFO, FOTOS_WINTER_GARDEN, WINTER_GARDEN } from "@/data/winter-garden";

/**
 * Banda de portada del reportaje Winter Garden (tablero «Banda en la portada» del lienzo).
 * Se retira sola cuando termina la exposición.
 */
export function BandaReportaje() {
  const foto = FOTOS_WINTER_GARDEN.daydream;
  return (
    <HastaFecha hasta={WINTER_GARDEN.hasta}>
      <section className="mx-auto max-w-7xl px-4 pt-7 sm:pt-12" aria-label="Entrevista destacada">
        <Link
          href={WINTER_GARDEN.href}
          className="group grid border-[3px] border-[#0a0a0a] bg-[#100f0e] text-white lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]"
        >
          <span className="relative block min-h-[250px] overflow-hidden sm:min-h-[340px] lg:min-h-[400px]">
            <Image src={foto.src} alt={foto.alt} fill sizes="(max-width: 1024px) 100vw, 720px" className="object-cover object-[70%_50%]" />
            <span className="absolute bottom-2.5 left-2.5 bg-black/65 px-[7px] py-[3px] text-xs text-white">Foto: {FOTOGRAFO}</span>
          </span>
          <span className="flex flex-col gap-3 px-[18px] py-5 lg:gap-4 lg:p-9">
            <span className="kicker text-xs text-[#ecdcbc]">Entrevista propia · Park Hotel Tokyo</span>
            <h2 className="text-[28px] font-black leading-[1.06] tracking-[-0.025em] underline-offset-4 group-hover:underline lg:text-[40px]">
              Yoshitaka Amano, más allá de Final Fantasy
            </h2>
            <span className="text-[15px] leading-relaxed text-[#e9e4da] lg:text-[17px]">
              Park Hotel Tokyo nos confirma siete obras de Amano en su exposición de invierno, con entrada gratuita. Hablamos con el hotel sobre cómo llegaron hasta allí.
            </span>
            <span className="kicker mt-auto flex flex-wrap justify-between gap-x-6 gap-y-2 border-t border-[#56524c] pt-4 text-xs">
              <span className="text-[#bdb6aa]">Hasta el 21 de febrero de 2027</span>
              <span>Leer la entrevista →</span>
            </span>
          </span>
        </Link>
      </section>
    </HastaFecha>
  );
}
