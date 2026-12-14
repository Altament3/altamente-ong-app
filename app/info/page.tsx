import Link from "next/link";
import { TELEGRAM_CONTACTO, TELEGRAM_LINK } from "@/lib/contacto";

export const metadata = {
  title: "Información para socios · Axel's Magic Garden",
};

function Seccion({ id, titulo, children }: { id?: string; titulo: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 border-t border-neutral-100 pt-6">
      <h2 className="inline-block text-lg font-bold text-emerald-800 mb-4 pb-1 border-b-2 border-emerald-500">
        {titulo}
      </h2>
      <div className="space-y-3 text-sm text-neutral-700 leading-relaxed">{children}</div>
    </section>
  );
}

export default function InfoPage() {
  return (
    <main className="max-w-2xl mx-auto px-4 py-10 pb-28 space-y-8">
      <header>
        <h1 className="text-2xl font-bold text-neutral-900">Información para socios</h1>
        <p className="text-sm text-neutral-500 mt-2">
          Cómo funcionan los pedidos, las entregas y los pagos. Ante cualquier duda, escribinos por
          Telegram a{" "}
          <a href={TELEGRAM_LINK} target="_blank" rel="noopener noreferrer" className="text-emerald-700 font-medium">
            @{TELEGRAM_CONTACTO}
          </a>
          .
        </p>
      </header>

      <Seccion titulo="Días y horarios">
        <div className="overflow-hidden rounded-xl border border-neutral-200">
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 text-neutral-500">
              <tr>
                <th className="text-left font-medium px-3 py-2">Día</th>
                <th className="text-left font-medium px-3 py-2">Pedidos hasta</th>
                <th className="text-left font-medium px-3 py-2">Entrega</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              <tr>
                <td className="px-3 py-2">Martes a viernes</td>
                <td className="px-3 py-2 font-medium">17:00</td>
                <td className="px-3 py-2">19:30 a 22:30</td>
              </tr>
              <tr>
                <td className="px-3 py-2">Sábados</td>
                <td className="px-3 py-2 font-medium">14:30</td>
                <td className="px-3 py-2">17:00 a 20:00</td>
              </tr>
              <tr className="text-neutral-400">
                <td className="px-3 py-2">Domingos y lunes</td>
                <td className="px-3 py-2" colSpan={2}>Sin entregas</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          <strong>Pedidos fuera de horario:</strong> pasan para el día de entrega siguiente. Lo que
          llega después del cierre del sábado, el domingo o el lunes se entrega el <strong>martes</strong>.
        </p>
      </Seccion>

      <Seccion titulo="Envíos">
        <p>
          <strong>CABA</strong>
        </p>
        <div className="overflow-hidden rounded-xl border border-neutral-200">
          <table className="w-full text-sm">
            <tbody className="divide-y divide-neutral-100">
              <tr>
                <td className="px-3 py-2">Envío</td>
                <td className="px-3 py-2 text-right font-medium whitespace-nowrap">$8.000</td>
              </tr>
              <tr>
                <td className="px-3 py-2">Con 5 g o más de flores</td>
                <td className="px-3 py-2 text-right font-medium whitespace-nowrap">$6.000</td>
              </tr>
              <tr>
                <td className="px-3 py-2">
                  Llevando 10 g Premium o Premium VIP, 15 g Semipremium o 20 g Low Cost de una misma
                  categoría
                </td>
                <td className="px-3 py-2 text-right font-semibold text-emerald-700 whitespace-nowrap">
                  Gratis
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          <strong>GBA:</strong> desde $15.000 según la dirección. El valor se confirma por Telegram
          después de hacer el pedido, con descuento en caso de corresponder según la cantidad del
          pedido.
        </p>
        <p className="text-neutral-500">
          Para la promo de envío cuentan solo las flores (no los hongos, aceites, cremas ni
          comestibles).
        </p>
      </Seccion>

      <Seccion titulo="Formas de pago">
        <p>
          <strong>Efectivo:</strong> se paga al recibir el pedido.
        </p>
        <p>
          <strong>Transferencia:</strong> al confirmar el pedido te mostramos el alias y el titular.
          Mandanos el comprobante por Telegram apenas recibís el pedido.
        </p>
      </Seccion>

      <Seccion titulo="Recepción del pedido">
        <p>
          <strong>Si pagás en efectivo</strong>, tiene que haber alguien para recibir y pagar. No
          dejamos pedidos en conserjería, seguridad ni con terceros si el pedido no está pago.
        </p>
        <p>
          <strong>Si pagás por transferencia</strong>, lo ideal es que nos mandes el comprobante
          antes de recibir. También podés transferir unos minutos después, pero en ese caso te
          pedimos que nos mandes el comprobante lo antes posible.
        </p>
      </Seccion>

      <Seccion titulo="Cancelaciones">
        <p>
          Podés cancelar tu pedido escribiéndonos por Telegram <strong>antes del horario de cierre</strong>{" "}
          de pedidos de ese día (17:00 de martes a viernes, 14:30 los sábados).
        </p>
      </Seccion>

      <Seccion titulo="Cambios">
        <p>
          Si algo no te convenció, <strong>escribinos por Telegram antes de hacer cualquier uso del
          producto</strong>, así lo charlamos y lo evaluamos.
        </p>
      </Seccion>

      <Seccion titulo="Confidencialidad">
        <p>
          Esta web es de <strong>uso exclusivo para socios de nuestra comunidad</strong>.
        </p>
        <p>
          Si querés hacerle un pedido a un familiar o amigo/a, <strong>hacelo desde tu sesión</strong>{" "}
          pero completá los datos de envío (nombre, dirección y teléfono) <strong>con los de esa
          persona</strong>.
        </p>
        <p>
          En <strong>Notas</strong> contanos para quién es (por ejemplo: &quot;pedido para mi mamá&quot;
          o &quot;para mi primo&quot;), así sabemos quién es y se lo entregamos sin problema.
        </p>
      </Seccion>

      <Seccion id="app" titulo="Tené la web como app en tu celu">
        <p>
          <strong>iPhone (con Safari):</strong>
        </p>
        <ol className="list-decimal pl-5 space-y-1">
          <li>
            Abrí <strong>Safari</strong> y entrá a <strong>www.axelsmagicgarden.com.ar</strong>.
          </li>
          <li>
            Tocá el botón <strong>Compartir</strong> (el cuadrado con la flecha hacia arriba).
          </li>
          <li>
            Deslizá hacia abajo y tocá <strong>&quot;Agregar a pantalla de inicio&quot;</strong>.
          </li>
          <li>
            Tocá <strong>Agregar</strong>.
          </li>
        </ol>
        <p className="pt-2">
          <strong>Android (con Chrome):</strong>
        </p>
        <ol className="list-decimal pl-5 space-y-1">
          <li>
            Abrí <strong>Chrome</strong> y entrá a <strong>www.axelsmagicgarden.com.ar</strong>.
          </li>
          <li>
            Tocá los <strong>tres puntitos ⋮</strong> arriba a la derecha.
          </li>
          <li>
            Tocá <strong>&quot;Agregar a la pantalla principal&quot;</strong> o{" "}
            <strong>&quot;Instalar app&quot;</strong>.
          </li>
          <li>
            Confirmá con <strong>Agregar</strong> o <strong>Instalar</strong>.
          </li>
        </ol>
        <p className="pt-2">
          Te queda el ícono de <strong>Magic Garden</strong> en el inicio y se abre como una app.
        </p>
        <p className="text-neutral-500">
          Si abriste el link desde Instagram o WhatsApp, copialo y pegalo en Safari o Chrome: desde
          esas apps no aparece la opción.
        </p>
      </Seccion>

      <Seccion id="no-carga" titulo="¿No te carga la web?">
        <ol className="list-decimal pl-5 space-y-2">
          <li>
            Activá y desactivá el <strong>modo avión</strong> y volvé a intentar.
          </li>
          <li>
            Entrá escribiendo la dirección completa: <strong>www.axelsmagicgarden.com.ar</strong>.
          </li>
          <li>
            Si sigue sin andar, usá <strong>altamente-ong-app.vercel.app</strong>: es la misma web y
            entrás con la misma cuenta.
          </li>
          <li>
            Si al ingresar queda en &quot;Ingresando…&quot;, esperá el aviso y probá con WiFi.
          </li>
          <li>
            ¿Te olvidaste la contraseña?{" "}
            <Link href="/recuperar" className="text-emerald-700 font-medium">
              Pedí una nueva acá
            </Link>
            .
          </li>
        </ol>
        <p className="text-neutral-500">
          Para salir de tu cuenta, tocá <strong>Cerrar sesión</strong> arriba a la derecha.
        </p>
      </Seccion>

      <div className="border-t border-neutral-100 pt-6 text-center">
        <a
          href={TELEGRAM_LINK}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block w-full sm:w-auto px-6 py-3 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-medium"
        >
          Escribinos por Telegram (@{TELEGRAM_CONTACTO})
        </a>
        <p className="mt-4">
          <Link href="/catalogo" className="text-sm text-emerald-700">
            ← Volver al catálogo
          </Link>
        </p>
      </div>

      <p className="text-center text-lg font-semibold text-emerald-700 pt-2">¡Gracias! 💚</p>
    </main>
  );
}
