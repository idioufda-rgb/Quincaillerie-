"use client";

import { useActionState, useState } from "react";
import { Bouton, Champ, Message, Saisie } from "@/components/ui";
import type { EtatAction } from "@/lib/types";

const TYPES = [
  { valeur: "Entrée", titre: "Entrée", aide: "Marchandise reçue : la quantité s'ajoute au stock." },
  { valeur: "Inventaire", titre: "Inventaire", aide: "Quantité comptée en rayon : elle remplace le stock actuel." },
  { valeur: "Perte", titre: "Perte", aide: "Produit cassé, perdu ou abîmé : la quantité est retirée." },
] as const;

export function FormulaireStock({
  action,
  unite,
}: {
  action: (etat: EtatAction, formData: FormData) => Promise<EtatAction>;
  unite: string;
}) {
  const [etat, envoyer, enCours] = useActionState(action, null);
  const [type, setType] = useState<(typeof TYPES)[number]["valeur"]>("Entrée");
  const actif = TYPES.find((t) => t.valeur === type)!;

  return (
    <form action={envoyer} className="space-y-4">
      <fieldset>
        <legend className="sr-only">Type de mouvement</legend>
        <div className="grid grid-cols-3 gap-1 rounded-lg border border-trait p-1">
          {TYPES.map((t) => (
            <label
              key={t.valeur}
              className={`cursor-pointer rounded-md py-2 text-center text-[14px] ${
                type === t.valeur ? "bg-acier font-semibold text-white" : "text-gris hover:text-encre"
              }`}
            >
              <input
                type="radio"
                name="type"
                value={t.valeur}
                checked={type === t.valeur}
                onChange={() => setType(t.valeur)}
                className="sr-only"
              />
              {t.titre}
            </label>
          ))}
        </div>
        <p className="mt-2 text-[13px] text-gris">{actif.aide}</p>
      </fieldset>

      <Champ label={type === "Inventaire" ? `Quantité comptée (${unite})` : `Quantité (${unite})`}>
        <Saisie name="quantite" inputMode="decimal" required />
      </Champ>
      <Champ label="Note" aide="Facultatif : fournisseur, bon de livraison, raison…">
        <Saisie name="note" />
      </Champ>
      <Message etat={etat} />
      <Bouton type="submit" className="w-full" disabled={enCours}>
        {enCours ? "Enregistrement…" : `Enregistrer ${type === "Entrée" ? "l'entrée" : type === "Perte" ? "la perte" : "l'inventaire"}`}
      </Bouton>
    </form>
  );
}
