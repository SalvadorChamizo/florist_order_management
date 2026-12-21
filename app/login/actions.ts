"use server";

import { redirect } from "next/navigation";
import { findProfile } from "@/lib/auth";
import { createSupabaseClient } from "@/lib/supabase";

export type LoginState = { error?: string; email?: string };

export async function login(_state: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { email, error: "Escribe el correo y la contraseña." };

  const supabase = await createSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return {
      email,
      error:
        error.code === "invalid_credentials"
          ? "El correo o la contraseña no son correctos."
          : "No se ha podido entrar. Espera un momento y vuelve a intentarlo.",
    };
  }
  if (!(await findProfile(data.user.id))) {
    await supabase.auth.signOut({ scope: "local" });
    return { email, error: "Esta cuenta no tiene acceso a los pedidos." };
  }
  redirect("/pedidos");
}

export async function logout() {
  const supabase = await createSupabaseClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
