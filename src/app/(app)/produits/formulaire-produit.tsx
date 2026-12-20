"use client";

import { useActionState, useState } from "react";
import { Bouton, Champ, Liste, Message, Saisie } from "@/components/ui";
import { UNITES, type Categorie, type EtatAction, type Produit } from "@/lib/types";

type Props = {
  action: (etat: EtatAction, formData: FormData) => Promise<EtatAction>;
  categories: Categorie[];
  produit?: Produit;
  messageInitial?: string;
};

export function FormulaireProduit({ action, categories, produit, messageInitial }: Props) {
  const [etat, envoyer, enCours] = useActionState(action, messageInitial ? { ok: messageInitial } : null);
  const [nouvelleCat, setNouvelleCat] = useState(categories.length === 0);
  const creation = !produit;

  return (
    <form action={envoyer} className="space-y-5">
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="sr-only">Identification</legend>
        <div className="sm:col-span-2">
          <Champ label="Nom du produit">
            <Saisie name="nom" defaultValue={produit?.nom} placeholder="Ciment CPJ 45 – sac de 50 kg" required autoFocus={creation} />
          </Champ>
        </div>

        <Champ label="Catégorie">
          {nouvelleCat ? (
            <Saisie name="nouvelle_categorie" placeholder="Nom de la nouvelle catégorie" />
          ) : (
            <Liste name="categorie_id" defaultValue={produit?.categorie_id ?? ""}>
              <option value="">Sans catégorie</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </Liste>
          )}
          {categories.length > 0 && (
            <button type="button" onClick={() => setNouvelleCat(!nouvelleCat)} className="mt-1 text-[13px] font-medium text-bleu">
              {nouvelleCat ? "Choisir une catégorie existante" : "Créer une nouvelle catégorie"}
            </button>
          )}
        </Champ>

        <Champ label="Unité de vente">
          <Liste name="unite" defaultValue={produit?.unite ?? "Pièce"}>
            {UNITES.map((u) => (
              <option key={u}>{u}</option>
            ))}
          </Liste>
        </Champ>

        <Champ label="Référence" aide="Laissez vide pour la générer automatiquement.">
          <Saisie name="reference" defaultValue={produit?.reference} placeholder="PLO-0001" />
        </Champ>

        <Champ label="Code-barres" aide="Facultatif.">
          <Saisie name="code_barre" defaultValue={produit?.code_barre} inputMode="numeric" />
        </Champ>
      </fieldset>

      <fieldset className="grid gap-4 border-t border-trait pt-5 sm:grid-cols-3">
        <legend className="mb-1 font-semibold text-acier">Prix en FCFA</legend>
        <Champ label="Prix d'achat">
          <Saisie name="prix_achat" defaultValue={produit?.prix_achat ?? ""} inputMode="numeric" placeholder="0" />
        </Champ>
        <Champ label="Prix de vente au détail">
          <Saisie name="prix_detail" defaultValue={produit?.prix_detail ?? ""} inputMode="numeric" required />
        </Champ>
        <Champ label="Prix de gros" aide="Vide = prix au détail.">
          <Saisie name="prix_gros" defaultValue={produit ? produit.prix_gros : ""} inputMode="numeric" />
        </Champ>
        <Champ label="TVA (%)" aide="0 si non applicable.">
          <Saisie name="tva" defaultValue={produit?.tva ?? 0} inputMode="decimal" />
        </Champ>
      </fieldset>

      <fieldset className="grid gap-4 border-t border-trait pt-5 sm:grid-cols-3">
        <legend className="mb-1 font-semibold text-acier">Stock</legend>
        {creation && (
          <Champ label="Quantité en stock aujourd'hui">
            <Saisie name="stock_initial" inputMode="decimal" placeholder="0" />
          </Champ>
        )}
        <Champ label="Seuil d'alerte" aide="Vous êtes prévenu en dessous de cette quantité.">
          <Saisie name="seuil_alerte" defaultValue={produit?.seuil_alerte ?? 5} inputMode="decimal" />
        </Champ>
      </fieldset>

      <Message etat={etat} />

      <div className="flex flex-wrap gap-2 border-t border-trait pt-5">
        <Bouton type="submit" disabled={enCours}>
          {enCours ? "Enregistrement…" : creation ? "Enregistrer le produit" : "Enregistrer les modifications"}
        </Bouton>
        {creation && (
          <Bouton type="submit" name="suivant" value="1" variante="secondaire" disabled={enCours}>
            Enregistrer et ajouter un autre
          </Bouton>
        )}
      </div>
    </form>
  );
}
