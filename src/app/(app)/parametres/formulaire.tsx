"use client";

import { useActionState } from "react";
import { Bouton, Champ, Message, Saisie, styleInput } from "@/components/ui";
import type { Boutique } from "@/lib/types";
import { modifierBoutique } from "./actions";

export function FormulaireBoutique({ boutique, modifiable }: { boutique: Boutique; modifiable: boolean }) {
  const [etat, envoyer, enCours] = useActionState(modifierBoutique, null);
  return (
    <form action={envoyer} className="space-y-4">
      <fieldset disabled={!modifiable} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Champ label="Nom de la boutique">
            <Saisie name="nom" defaultValue={boutique.nom} required />
          </Champ>
        </div>
        <Champ label="Téléphone">
          <Saisie name="telephone" defaultValue={boutique.telephone} type="tel" />
        </Champ>
        <Champ label="E-mail">
          <Saisie name="email" defaultValue={boutique.email} type="email" />
        </Champ>
        <div className="sm:col-span-2">
          <Champ label="Adresse">
            <Saisie name="adresse" defaultValue={boutique.adresse} />
          </Champ>
        </div>
        <div className="sm:col-span-2">
          <Champ label="Mentions en bas de facture" aide="NINEA, RCCM, conditions de retour…">
            <textarea name="mentions_facture" defaultValue={boutique.mentions_facture} rows={3} className={`${styleInput} py-2`} />
          </Champ>
        </div>
      </fieldset>
      <Message etat={etat} />
      {modifiable ? (
        <Bouton type="submit" disabled={enCours}>
          {enCours ? "Enregistrement…" : "Enregistrer"}
        </Bouton>
      ) : (
        <p className="text-[14px] text-gris">Seul le propriétaire de la boutique peut modifier ces informations.</p>
      )}
    </form>
  );
}
