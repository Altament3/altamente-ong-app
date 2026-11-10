import Image from "next/image";
import Link from "next/link";
import { Cormorant_Garamond, Poppins } from "next/font/google";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500"] });
const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600"],
  style: ["normal", "italic"],
});

// Textos de la portada: si cambia el nombre de la marca, se edita solo acá.
const NOMBRE = "Axel's Magic Garden";
const BAJADA = "Comunidad · Ciencia · Naturaleza";
const LEMA = "Desde la tierra hasta lo más alto del Bienestar";
const DESCRIPCION =
  "Promovemos el acceso responsable a la medicina natural mediante comunidad, evidencia científica y trazabilidad.";

// Ruta a la que lleva el botón "Entrar".
// Si la persona no inició sesión, el middleware la manda al login.
const ENTRAR_HREF = "/catalogo";

// Proporciones de las imágenes (ancho / alto) para que los textos y el botón
// queden siempre en el mismo lugar respecto del dibujo.
const DESKTOP_RATIO = 1717 / 916;
const MOBILE_RATIO = 720 / 1560;

type Medidas = {
  nombreTop: string;
  nombreSize: string;
  bajadaTop: string;
  bajadaSize: string;
  lemaTop: string;
  lemaSize: string;
  botonTop: string;
  descTop: string;
  descSize: string;
  descWidth: string;
};

const ESCRITORIO: Medidas = {
  nombreTop: "43.5%",
  nombreSize: "3.1cqw",
  bajadaTop: "53.5%",
  bajadaSize: "clamp(10px, 0.95cqw, 17px)",
  lemaTop: "63.5%",
  lemaSize: "clamp(18px, 2.1cqw, 38px)",
  botonTop: "73.5%",
  descTop: "82.5%",
  descSize: "clamp(12px, 1.15cqw, 20px)",
  descWidth: "36cqw",
};

const CELULAR: Medidas = {
  nombreTop: "32.8%",
  nombreSize: "6.4cqw",
  bajadaTop: "38.9%",
  bajadaSize: "clamp(9px, 2.4cqw, 15px)",
  lemaTop: "45.5%",
  lemaSize: "clamp(15px, 4.6cqw, 30px)",
  botonTop: "55.5%",
  descTop: "63%",
  descSize: "clamp(13px, 3.6cqw, 20px)",
  descWidth: "84cqw",
};

function Contenido({ m }: { m: Medidas }) {
  return (
    <>
      <p
        style={{ top: m.nombreTop, fontSize: m.nombreSize }}
        className={`${cormorant.className} absolute left-0 right-0 whitespace-nowrap text-center font-semibold uppercase leading-none tracking-[0.08em] text-[#2E3A26]`}
      >
        {NOMBRE}
      </p>

      <p
        style={{ top: m.bajadaTop, fontSize: m.bajadaSize }}
        className={`${poppins.className} absolute left-0 right-0 text-center uppercase tracking-[0.25em] text-[#2E3A26]`}
      >
        {BAJADA}
      </p>

      <h1
        style={{ top: m.lemaTop, fontSize: m.lemaSize }}
        className={`${cormorant.className} absolute left-0 right-0 px-4 text-center italic leading-snug text-[#8B5E34]`}
      >
        {LEMA}
      </h1>

      <Link
        href={ENTRAR_HREF}
        style={{ top: m.botonTop }}
        className={`${poppins.className} absolute left-1/2 -translate-x-1/2 rounded-full
          bg-[#2E3A26] px-10 py-3 text-base font-medium tracking-wide text-[#E9E4D6]
          shadow-sm transition-colors duration-200
          hover:bg-[#556B3C]
          focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D4A63A]`}
      >
        Entrar
      </Link>

      <p
        style={{ top: m.descTop, fontSize: m.descSize, width: m.descWidth }}
        className={`${poppins.className} absolute left-1/2 -translate-x-1/2 text-center leading-relaxed text-[#2E3A26]`}
      >
        {DESCRIPCION}
      </p>
    </>
  );
}

export default function Home() {
  return (
    <main className="flex h-dvh items-center justify-center overflow-hidden bg-[#EAE1D0]">
      {/* Pantallas horizontales (computador, tablet acostada) */}
      <div
        className="relative hidden shrink-0 landscape:block"
        style={{
          containerType: "inline-size",
          width: `max(100vw, calc(100dvh * ${DESKTOP_RATIO}))`,
          aspectRatio: `${DESKTOP_RATIO}`,
        }}
      >
        <Image
          src="/axels-inicio-escritorio.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-contain"
        />
        <Contenido m={ESCRITORIO} />
      </div>

      {/* Pantallas verticales (celular, tablet parada) */}
      <div
        className="relative block shrink-0 landscape:hidden"
        style={{
          containerType: "inline-size",
          width: `max(100vw, calc(100dvh * ${MOBILE_RATIO}))`,
          aspectRatio: `${MOBILE_RATIO}`,
        }}
      >
        <Image
          src="/axels-inicio-movil.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-contain"
        />
        <Contenido m={CELULAR} />
      </div>
    </main>
  );
}