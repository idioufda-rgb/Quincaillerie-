import type { Metadata } from "next";
import { getContexte } from "@/lib/contexte";
import { EnTete, Panneau } from "@/components/ui";
import { FormulaireBoutique } from "./formulaire";
import { LogoBoutique } from "./logo";

export const metadata: Metadata = { title: "Ma boutique" };

export default async function PageParametres() {
  const { boutique, role } = await getContexte();
  return (
    <>
      <EnTete titre="Ma boutique" sousTitre="Ces informations apparaissent sur les factures." />
      <Panneau titre="Logo" className="mb-5 max-w-2xl">
        <div className="p-5">
          <LogoBoutique boutiqueId={boutique.id} logoUrl={boutique.logo_url} modifiable={role === "proprietaire"} />
        </div>
      </Panneau>
      <Panneau titre="Informations" className="max-w-2xl">
        <div className="p-5">
          <FormulaireBoutique boutique={boutique} modifiable={role === "proprietaire"} />
        </div>
      </Panneau>
    </>
  );
}
