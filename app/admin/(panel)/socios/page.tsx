import { supabaseAdmin } from "@/lib/supabase-admin";
import { crearSocio, actualizarSocio } from "./actions";
import EliminarSocioButton from "./EliminarSocioButton";

const input = "w-full mt-1 border border-neutral-200 rounded-lg px-3 py-2";

function CamposDatos({
  nombre = "",
  telefono = "",
  telegram = "",
}: {
  nombre?: string;
  telefono?: string;
  telegram?: string;
}) {
  return (
    <>
      <div>
        <label className="text-sm text-neutral-600">Nombre completo</label>
        <input name="nombre" defaultValue={nombre} className={input} />
      </div>
      <div>
        <label className="text-sm text-neutral-600">Teléfono</label>
        <input name="telefono" type="tel" defaultValue={telefono} className={input} />
      </div>
      <div>
        <label className="text-sm text-neutral-600">Usuario de Telegram</label>
        <input
          name="telegram"
          defaultValue={telegram}
          placeholder="usuario (sin @)"
          autoCapitalize="none"
          className={input}
        />
      </div>
    </>
  );
}

export default async function SociosPage() {
  const { data } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
  const socios = (data?.users ?? [])
    .filter((u) => u.app_metadata?.role !== "admin")
    .sort((a, b) =>
      String(a.user_metadata?.nombre || a.email).localeCompare(
        String(b.user_metadata?.nombre || b.email),
        "es"
      )
    );

  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900 mb-6">Socios</h1>

      <form
        action={crearSocio}
        className="mb-8 border border-neutral-200 rounded-xl p-4 space-y-3 max-w-md"
      >
        <p className="font-medium text-neutral-900">Agregar socio nuevo</p>
        <CamposDatos />
        <div>
          <label className="text-sm text-neutral-600">Email *</label>
          <input name="email" type="email" required className={input} />
        </div>
        <div>
          <label className="text-sm text-neutral-600">Contraseña *</label>
          <input name="password" type="text" required minLength={6} className={input} />
          <p className="text-xs text-neutral-400 mt-1">
            Se la vas a tener que pasar vos al socio/a por otro medio (Telegram, WhatsApp, etc).
          </p>
        </div>
        <p className="text-xs text-neutral-400">
          Con nombre, teléfono y Telegram cargados, en el checkout solo completa la dirección.
        </p>
        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700"
        >
          Crear cuenta
        </button>
      </form>

      <div className="space-y-2">
        {socios.map((s) => {
          const m = s.user_metadata ?? {};
          const completo = m.nombre && m.telefono && m.telegram;
          return (
            <div key={s.id} className="border-b border-neutral-100 py-3 text-sm">
              <div className="flex justify-between items-start gap-4">
                <div>
                  <p className="font-medium text-neutral-900">{m.nombre || "(sin nombre)"}</p>
                  <p className="text-neutral-500">{s.email}</p>
                  <p className="text-neutral-500">
                    {m.telefono || "sin teléfono"} · {m.telegram ? `@${m.telegram}` : "sin Telegram"}
                  </p>
                  {!completo && (
                    <p className="text-xs text-amber-700 mt-1">
                      ⚠️ Faltan datos: en el checkout los tiene que escribir a mano.
                    </p>
                  )}
                </div>
                <EliminarSocioButton userId={s.id} />
              </div>
              <details className="mt-2">
                <summary className="cursor-pointer text-emerald-700 text-sm">Editar datos</summary>
                <form
                  action={actualizarSocio.bind(null, s.id)}
                  className="mt-3 space-y-3 max-w-md border border-neutral-200 rounded-xl p-4"
                >
                  <CamposDatos nombre={m.nombre} telefono={m.telefono} telegram={m.telegram} />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700"
                  >
                    Guardar
                  </button>
                </form>
              </details>
            </div>
          );
        })}
        {socios.length === 0 && (
          <p className="text-neutral-500">Todavía no cargaste ningún socio.</p>
        )}
      </div>
    </div>
  );
}
