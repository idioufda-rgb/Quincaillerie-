"use client";

import Link from "next/link";
import { useActionState } from "react";
import { motDePasseOublie } from "../actions";
import { Bouton, Champ, Message, Saisie } from "@/components/ui";

export default function PageMotDePasseOublie() {
  const [etat, action, enCours] = useActionState(motDePasseOublie, null);

  return (
    <>
      <h1 className="text-[22px] font-bold text-acier">Mot de passe oublié</h1>
      <p className="mt-1 mb-5 text-gris">Nous vous envoyons un lien pour choisir un nouveau mot de passe.</p>
      <form action={action} className="space-y-4">
        <Champ label="Adresse e-mail">
          <Saisie name="email" type="email" autoComplete="email" inputMode="email" required />
        </Champ>
        <Message etat={etat} />
        <Bouton type="submit" className="w-full" disabled={enCours}>
          {enCours ? "Envoi…" : "Envoyer le lien"}
        </Bouton>
      </form>
      <p className="mt-5 text-center text-[14px]">
        <Link href="/connexion" className="font-medium text-bleu">
          Retour à la connexion
        </Link>
      </p>
    </>
  );
}
