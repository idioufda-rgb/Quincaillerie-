import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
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
      <div className="mt-4 w-full max-w-md rounded-xl border border-trait bg-white p-5 text-[14px]">
        <p className="font-semibold text-acier">Vous êtes caissier ?</p>
        <p className="mt-1 text-gris">
          Ne créez pas de boutique. Donnez votre adresse{" "}
          <span className="font-medium text-encre">{String(data.claims.email ?? "")}</span> au propriétaire : il vous ajoute
          depuis la page Équipe. Ensuite, actualisez cette page.
        </p>
        <Link href="/bienvenue" className="mt-3 inline-flex min-h-11 items-center font-semibold text-bleu">
          J&apos;ai été ajouté, actualiser
        </Link>
      </div>
    </main>
  );
}
