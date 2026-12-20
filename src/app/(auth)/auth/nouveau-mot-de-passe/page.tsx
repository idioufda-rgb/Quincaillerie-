"use client";

import { useActionState } from "react";
import { nouveauMotDePasse } from "../../actions";
import { Bouton, Champ, Message, Saisie } from "@/components/ui";

export default function PageNouveauMotDePasse() {
  const [etat, action, enCours] = useActionState(nouveauMotDePasse, null);

  return (
    <>
      <h1 className="text-[22px] font-bold text-acier">Nouveau mot de passe</h1>
      <p className="mt-1 mb-5 text-gris">Choisissez un mot de passe d&apos;au moins 8 caractères.</p>
      <form action={action} className="space-y-4">
        <Champ label="Nouveau mot de passe">
          <Saisie name="password" type="password" autoComplete="new-password" minLength={8} required />
        </Champ>
        <Champ label="Confirmer le mot de passe">
          <Saisie name="confirmation" type="password" autoComplete="new-password" minLength={8} required />
        </Champ>
        <Message etat={etat} />
        <Bouton type="submit" className="w-full" disabled={enCours}>
          {enCours ? "Enregistrement…" : "Enregistrer le mot de passe"}
        </Bouton>
      </form>
    </>
  );
}
