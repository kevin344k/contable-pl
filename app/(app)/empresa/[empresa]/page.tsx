import { redirect } from "next/navigation";

export default async function EmpresaIndex({
  params,
}: {
  params: Promise<{ empresa: string }>;
}) {
  const { empresa } = await params;
  redirect(`/empresa/${empresa}/dashboard`);
}
