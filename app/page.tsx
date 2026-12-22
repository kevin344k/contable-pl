import { redirect } from "next/navigation";
import { getUsuarioActual } from "@/lib/auth";

export default async function Home() {
  const usuario = await getUsuarioActual();
  if (!usuario) redirect("/login");
  const primera = usuario.membresias[0];
  redirect(primera ? `/empresa/${primera.empresa.id}/dashboard` : "/empresas");
}
