import type { Metadata } from "next";
import Link from "next/link";
import { getContexte } from "@/lib/contexte";
import { EnTete, Panneau } from "@/components/ui";
import { FormulaireProduit } from "../formulaire-produit";
import { creerProduit } from "../actions";
import type { Categorie } from "@/lib/types";

export const metadata: Metadata = { title: "Nouveau produit" };

export default async function PageNouveauProduit(props: PageProps<"/produits/nouveau">) {
  const { supabase, boutique } = await getContexte();
  const { ajoute } = await props.searchParams;
  const { data: categories } = await supabase
    .from("categories")
    .select("id, boutique_id, nom")
    .eq("boutique_id", boutique.id)
    .order("nom");

  return (
    <>
      <Link href="/produits" className="mb-2 inline-block text-[14px] font-medium text-bleu">
        Produits
      </Link>
      <EnTete titre="Nouveau produit" />
      <Panneau className="max-w-3xl p-5">
        <FormulaireProduit
          key={typeof ajoute === "string" ? ajoute : "nouveau"}
          action={creerProduit}
          categories={(categories ?? []) as Categorie[]}
          messageInitial={typeof ajoute === "string" ? `« ${ajoute} » a été ajouté. Vous pouvez saisir le suivant.` : undefined}
        />
      </Panneau>
    </>
  );
}
