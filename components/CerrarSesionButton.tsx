// Botón "Cerrar sesión": un formulario que llama a nuestro servidor,
// así funciona aunque el celular no pueda conectarse directo a Supabase.
export default function CerrarSesionButton({ className }: { className?: string }) {
  return (
    <form action="/api/auth/logout" method="post">
      <button
        type="submit"
        className={className ?? "text-sm text-neutral-500 hover:text-neutral-800"}
      >
        Cerrar sesión
      </button>
    </form>
  );
}
