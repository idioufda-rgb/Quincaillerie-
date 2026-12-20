import type { Metadata } from "next";
import Link from "next/link";
import { EnTete, Panneau } from "@/components/ui";
import { FormulaireClient } from "../formulaire-client";
import { creerClient } from "../actions";

export const metadata: Metadata = { title: "Nouveau client" };

export default function PageNouveauClient() {
  return (
    <>
      <Link href="/clients" className="mb-2 inline-block text-[14px] font-medium text-bleu">
        Clients
      </Link>
      <EnTete titre="Nouveau client" />
      <Panneau className="max-w-2xl p-5">
        <FormulaireClient action={creerClient} />
      </Panneau>
    </>
  );
}
