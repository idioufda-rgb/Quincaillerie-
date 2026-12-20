import type { Metadata } from "next";
import { getContexte } from "@/lib/contexte";
import { EnTete, Panneau } from "@/components/ui";
import { FormulaireBoutique } from "./formulaire";

export const metadata: Metadata = { title: "Ma boutique" };

export default async function PageParametres() {
  const { boutique, role } = await getContexte();
  return (
    <>
      <EnTete titre="Ma boutique" sousTitre="Ces informations apparaissent sur les factures." />
      <Panneau className="max-w-2xl p-5">
        <FormulaireBoutique boutique={boutique} modifiable={role === "proprietaire"} />
      </Panneau>
    </>
  );
}
