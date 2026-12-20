"use client";

import { useActionState } from "react";
import { creerBoutique } from "./actions";
import { Bouton, Champ, Message, Saisie } from "@/components/ui";

export function FormulaireBoutique() {
  const [etat, action, enCours] = useActionState(creerBoutique, null);
  return (
    <form action={action} className="space-y-4">
      <Champ label="Nom de la boutique">
        <Saisie name="nom" placeholder="Quincaillerie Diallo et Frères" required />
      </Champ>
      <Champ label="Adresse" aide="Elle apparaîtra sur vos factures.">
        <Saisie name="adresse" placeholder="Marché Tilène, Dakar" />
      </Champ>
      <Champ label="Téléphone">
        <Saisie name="telephone" type="tel" inputMode="tel" placeholder="77 000 00 00" />
      </Champ>
      <Message etat={etat} />
      <Bouton type="submit" className="w-full" disabled={enCours}>
        {enCours ? "Création…" : "Créer ma boutique"}
      </Bouton>
    </form>
  );
}
