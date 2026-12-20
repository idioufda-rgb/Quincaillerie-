"use client";

import { useActionState } from "react";
import { Bouton, Champ, Message, Saisie } from "@/components/ui";
import type { Client, EtatAction } from "@/lib/types";

export function FormulaireClient({
  action,
  client,
}: {
  action: (etat: EtatAction, formData: FormData) => Promise<EtatAction>;
  client?: Client;
}) {
  const [etat, envoyer, enCours] = useActionState(action, null);
  return (
    <form action={envoyer} className="grid gap-4 sm:grid-cols-2">
      <Champ label="Prénom">
        <Saisie name="prenom" defaultValue={client?.prenom} autoComplete="off" />
      </Champ>
      <Champ label="Nom">
        <Saisie name="nom" defaultValue={client?.nom} required autoComplete="off" />
      </Champ>
      <Champ label="Téléphone" aide="Sert à envoyer les factures par WhatsApp.">
        <Saisie name="telephone" defaultValue={client?.telephone} type="tel" inputMode="tel" />
      </Champ>
      <Champ label="E-mail">
        <Saisie name="email" defaultValue={client?.email} type="email" />
      </Champ>
      <div className="sm:col-span-2">
        <Champ label="Adresse ou chantier">
          <Saisie name="adresse" defaultValue={client?.adresse} />
        </Champ>
      </div>
      <div className="space-y-3 sm:col-span-2">
        <Message etat={etat} />
        <Bouton type="submit" disabled={enCours}>
          {enCours ? "Enregistrement…" : client ? "Enregistrer les modifications" : "Ajouter le client"}
        </Bouton>
      </div>
    </form>
  );
}
