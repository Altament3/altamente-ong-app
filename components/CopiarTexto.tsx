"use client";

import { useState } from "react";

export default function CopiarTexto({ texto, etiqueta = "Copiar" }: { texto: string; etiqueta?: string }) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Si el navegador no deja copiar, el texto igual está a la vista
    }
  }

  return (
    <button
      type="button"
      onClick={copiar}
      className="text-xs font-medium px-3 py-1.5 rounded-lg border border-emerald-600 text-emerald-700 hover:bg-emerald-50"
    >
      {copiado ? "¡Copiado! ✓" : etiqueta}
    </button>
  );
}
