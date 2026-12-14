import { TELEGRAM_LINK } from "@/lib/contacto";

// Botón flotante para escribirnos por Telegram (abajo a la derecha)
export default function BotonTelegram({ arriba = false }: { arriba?: boolean }) {
  return (
    <a
      href={TELEGRAM_LINK}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Escribinos por Telegram"
      className={`fixed ${arriba ? "bottom-24" : "bottom-5"} right-5 z-20 flex items-center gap-2 rounded-full bg-sky-500 hover:bg-sky-600 text-white shadow-lg pl-3 pr-4 py-3`}
    >
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden="true">
        <path d="M21.9 4.3 18.7 19.4c-.2 1.1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.3-5L18 6.2c.4-.4-.1-.6-.6-.2L6.2 13l-4.8-1.5c-1-.3-1.1-1 .2-1.5L20.5 2.8c.9-.3 1.7.2 1.4 1.5Z" />
      </svg>
      <span className="text-sm font-medium">Consultas</span>
    </a>
  );
}
