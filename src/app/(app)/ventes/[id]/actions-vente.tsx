"use client";

import { useActionState, useState } from "react";
import { Printer } from "lucide-react";
import { Bouton, Champ, Liste, Message, Saisie } from "@/components/ui";
import { MODES_PAIEMENT, type EtatAction } from "@/lib/types";

type Action = (etat: EtatAction, formData: FormData) => Promise<EtatAction>;

export function BoutonImprimer() {
  return (
    <Bouton type="button" variante="secondaire" onClick={() => window.print()}>
      <Printer size={18} aria-hidden="true" />
      Imprimer
    </Bouton>
  );
}

export function FormulairePaiement({ action, reste }: { action: Action; reste: number }) {
  const [etat, envoyer, enCours] = useActionState(action, null);
  return (
    <form action={envoyer} className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <Champ label="Montant (FCFA)">
          <Saisie name="montant" inputMode="numeric" defaultValue={reste} required className="chiffres" />
        </Champ>
        <Champ label="Mode">
          <Liste name="mode" defaultValue="Espèces">
            {MODES_PAIEMENT.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </Liste>
        </Champ>
      </div>
      <Message etat={etat} />
      <Bouton type="submit" className="w-full" disabled={enCours}>
        {enCours ? "Enregistrement…" : "Enregistrer le paiement"}
      </Bouton>
    </form>
  );
}

export function FormulaireAnnulation({ action }: { action: Action }) {
  const [ouvert, setOuvert] = useState(false);
  const [etat, envoyer, enCours] = useActionState(action, null);

  if (!ouvert)
    return (
      <Bouton type="button" variante="danger" onClick={() => setOuvert(true)}>
        Annuler la vente
      </Bouton>
    );

  return (
    <form action={envoyer} className="space-y-3 rounded-lg border border-danger/40 bg-danger-pale/40 p-4">
      <p className="text-[14px]">
        Les produits seront remis en stock et la vente ne comptera plus dans les chiffres. Les paiements déjà reçus sont à
        rembourser au client en dehors de l&apos;application.
      </p>
      <Champ label="Motif de l'annulation">
        <Saisie name="motif" required placeholder="Erreur de saisie, retour client…" />
      </Champ>
      <Message etat={etat} />
      <div className="flex gap-2">
        <Bouton type="submit" variante="danger" disabled={enCours}>
          {enCours ? "Annulation…" : "Confirmer l'annulation"}
        </Bouton>
        <Bouton type="button" variante="discret" onClick={() => setOuvert(false)}>
          Garder la vente
        </Bouton>
      </div>
    </form>
  );
}
