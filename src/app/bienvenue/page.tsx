import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { createClient } from "@/lib/supabase/server";
import { FormulaireBoutique } from "./formulaire";

export const metadata: Metadata = { title: "Bienvenue" };

export default async function PageBienvenue() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/connexion");

  const { count } = await supabase.from("membres").select("id", { count: "exact", head: true });
  if ((count ?? 0) > 0) redirect("/");
  // Caissier invité : rattaché à la boutique du propriétaire, sans créer de boutique.
  const { data: ajoutees } = await supabase.rpc("accepter_invitations");
  if (ajoutees) redirect("/");

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <Logo taille={40} className="mb-4" />
      <div className="w-full max-w-md rounded-xl border border-trait bg-white p-6">
        <h1 className="text-[22px] font-bold text-acier">Votre boutique</h1>
        <p className="mt-1 mb-5 text-gris">
          Dernière étape : présentez votre quincaillerie. Les catégories courantes (plomberie, électricité, peinture…)
          seront créées pour vous.
        </p>
        <FormulaireBoutique />
      </div>
      <p className="mt-4 max-w-md text-center text-[14px] text-gris">
        Vous êtes caissier ? Demandez au propriétaire de vous ajouter depuis sa page Équipe avec l&apos;adresse{" "}
        <span className="font-medium text-encre">{String(data.claims.email ?? "")}</span>, puis rechargez cette page.
      </p>
    </main>
  );
}
