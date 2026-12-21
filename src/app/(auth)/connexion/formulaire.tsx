"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { connexion, inscription } from "../actions";
import { Bouton, Champ, Message, Saisie } from "@/components/ui";

export function FormulaireConnexion() {
  const [mode, setMode] = useState<"connexion" | "inscription">("connexion");
  const [etatC, actionC, enCoursC] = useActionState(connexion, null);
  const [etatI, actionI, enCoursI] = useActionState(inscription, null);
  const [erreurLocale, setErreurLocale] = useState<string | null>(null);
  const inscrire = mode === "inscription";

  // Vérifie la confirmation avant l'envoi : en cas d'erreur, le formulaire garde ce qui a été saisi.
  function verifier(e: React.FormEvent<HTMLFormElement>) {
    if (!inscrire) return;
    const f = new FormData(e.currentTarget);
    if (f.get("password") !== f.get("confirmation")) {
      e.preventDefault();
      setErreurLocale("Les deux mots de passe ne sont pas identiques.");
    } else setErreurLocale(null);
  }

  return (
    <>
      <h1 className="text-[22px] font-bold text-acier">{inscrire ? "Créer un compte" : "Connexion"}</h1>
      <p className="mt-1 mb-5 text-gris">
        {inscrire ? "Pour gérer le stock et la caisse de votre boutique." : "Accédez à votre espace de gestion."}
      </p>

      <form action={inscrire ? actionI : actionC} onSubmit={verifier} className="space-y-4">
        {inscrire && (
          <Champ label="Votre nom">
            <Saisie name="nom_complet" autoComplete="name" required />
          </Champ>
        )}
        <Champ label="Adresse e-mail">
          <Saisie name="email" type="email" autoComplete="email" inputMode="email" required />
        </Champ>
        <Champ label="Mot de passe" aide={inscrire ? "Au moins 8 caractères." : undefined}>
          <Saisie
            name="password"
            type="password"
            autoComplete={inscrire ? "new-password" : "current-password"}
            minLength={inscrire ? 8 : undefined}
            required
          />
        </Champ>
        {inscrire && (
          <Champ label="Confirmer le mot de passe" aide="Retapez le même mot de passe.">
            <Saisie name="confirmation" type="password" autoComplete="new-password" minLength={8} required />
          </Champ>
        )}

        <Message etat={erreurLocale ? { erreur: erreurLocale } : inscrire ? etatI : etatC} />

        <Bouton type="submit" className="w-full" disabled={enCoursC || enCoursI}>
          {enCoursC || enCoursI ? "Veuillez patienter…" : inscrire ? "Créer mon compte" : "Se connecter"}
        </Bouton>
      </form>

      <div className="mt-5 flex flex-col items-center gap-2 text-[14px]">
        {!inscrire && (
          <Link href="/mot-de-passe-oublie" className="font-medium text-bleu">
            Mot de passe oublié
          </Link>
        )}
        <button type="button" onClick={() => {
            setErreurLocale(null);
            setMode(inscrire ? "connexion" : "inscription");
          }} className="font-medium text-bleu">
          {inscrire ? "J'ai déjà un compte" : "Créer un compte"}
        </button>
      </div>
    </>
  );
}
