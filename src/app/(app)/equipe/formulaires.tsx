"use client";

import { useActionState, useState } from "react";
import { Bouton, Champ, Message, Saisie } from "@/components/ui";
import { ajouterCaissier, annulerInvitation, retirerMembre } from "./actions";

export function FormulaireCaissier() {
  const [etat, envoyer, enCours] = useActionState(ajouterCaissier, null);
  return (
    <form action={envoyer} className="space-y-3">
      <Champ label="E-mail du caissier" aide="Il pourra créer son compte avec cette adresse, avant ou après votre ajout.">
        <Saisie name="email" type="email" inputMode="email" autoComplete="off" required placeholder="caissier@exemple.sn" />
      </Champ>
      <Message etat={etat} />
      <Bouton type="submit" disabled={enCours}>
        {enCours ? "Ajout…" : "Ajouter à l'équipe"}
      </Bouton>
    </form>
  );
}

export function BoutonRetirer({ userId, nom }: { userId: string; nom: string }) {
  const [confirmer, setConfirmer] = useState(false);
  if (!confirmer)
    return (
      <button type="button" onClick={() => setConfirmer(true)} className="min-h-11 px-2 text-[14px] font-medium text-danger">
        Retirer
      </button>
    );
  return (
    <form action={retirerMembre.bind(null, userId)} className="flex items-center gap-2">
      <span className="text-[13px] text-gris">Retirer {nom} ?</span>
      <Bouton type="submit" variante="danger">
        Oui
      </Bouton>
      <button type="button" onClick={() => setConfirmer(false)} className="min-h-11 px-2 text-[14px] text-gris">
        Non
      </button>
    </form>
  );
}

export function BoutonAnnulerInvitation({ id }: { id: string }) {
  return (
    <form action={annulerInvitation.bind(null, id)}>
      <button type="submit" className="min-h-11 px-2 text-[14px] font-medium text-danger">
        Annuler
      </button>
    </form>
  );
}
