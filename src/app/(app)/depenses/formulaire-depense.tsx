"use client";

import { useActionState, useEffect, useRef } from "react";
import { Bouton, Champ, Liste, Message, Saisie } from "@/components/ui";
import { CATEGORIES_DEPENSE, MODES_PAIEMENT } from "@/lib/types";
import { creerDepense } from "./actions";

export function FormulaireDepense({ aujourdhui }: { aujourdhui: string }) {
  const [etat, envoyer, enCours] = useActionState(creerDepense, null);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (etat?.ok) form.current?.reset();
  }, [etat]);

  return (
    <form ref={form} action={envoyer} className="space-y-4">
      <Champ label="Libellé">
        <Saisie name="libelle" placeholder="Transport de marchandises" required />
      </Champ>
      <div className="grid grid-cols-2 gap-3">
        <Champ label="Montant (FCFA)">
          <Saisie name="montant" inputMode="numeric" required className="chiffres" />
        </Champ>
        <Champ label="Date">
          <Saisie name="date_depense" type="date" defaultValue={aujourdhui} required />
        </Champ>
        <Champ label="Catégorie">
          <Liste name="categorie" defaultValue="Divers">
            {CATEGORIES_DEPENSE.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Liste>
        </Champ>
        <Champ label="Payé par">
          <Liste name="mode" defaultValue="Espèces">
            {MODES_PAIEMENT.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </Liste>
        </Champ>
      </div>
      <Message etat={etat} />
      <Bouton type="submit" className="w-full" disabled={enCours}>
        {enCours ? "Enregistrement…" : "Enregistrer la dépense"}
      </Bouton>
    </form>
  );
}
