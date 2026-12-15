"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { createSupabaseServerClient } from "@/lib/supabase-server";

async function exigirAdmin() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.app_metadata?.role !== "admin") {
    throw new Error("No autorizado");
  }
}

const texto = (formData: FormData, campo: string) =>
  ((formData.get(campo) as string) ?? "").trim();

// Usuario de Telegram sin @ ni espacios
const limpiarTelegram = (v: string) => v.replace(/^@+/, "").replace(/\s/g, "");

function leerDatos(formData: FormData) {
  return {
    nombre: texto(formData, "nombre") || null,
    telefono: texto(formData, "telefono") || null,
    telegram: limpiarTelegram(texto(formData, "telegram")) || null,
  };
}

export async function crearSocio(formData: FormData) {
  await exigirAdmin();
  const email = texto(formData, "email");
  const password = formData.get("password") as string;

  const { error } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: leerDatos(formData),
    app_metadata: { role: "socio" },
  });

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/admin/socios");
}

// Editar nombre, teléfono y Telegram de una socia que ya existe
export async function actualizarSocio(userId: string, formData: FormData) {
  await exigirAdmin();
  const { data, error: errorLeer } = await supabaseAdmin.auth.admin.getUserById(userId);
  if (errorLeer || !data.user) {
    throw new Error(errorLeer?.message ?? "No se encontró la cuenta");
  }

  const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
    user_metadata: { ...(data.user.user_metadata ?? {}), ...leerDatos(formData) },
  });

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/admin/socios");
}

export async function eliminarSocio(userId: string) {
  await exigirAdmin();
  const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/admin/socios");
}
