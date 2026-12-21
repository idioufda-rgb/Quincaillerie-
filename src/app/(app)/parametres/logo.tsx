"use client";

import { useRef, useState, useTransition } from "react";
import { ImageUp } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Bouton, Message } from "@/components/ui";
import type { EtatAction } from "@/lib/types";
import { enregistrerLogo, supprimerLogo } from "./actions";

const TAILLE_MAX = 400; // px : largement assez pour le menu et la facture
const POIDS_MAX = 5 * 1024 * 1024; // fichier d'origine accepté jusqu'à 5 Mo

/** Redimensionne l'image dans le navigateur et la convertit en PNG (garde la transparence). */
async function preparerImage(fichier: File): Promise<Blob> {
  const image = await createImageBitmap(fichier);
  const echelle = Math.min(1, TAILLE_MAX / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * echelle);
  canvas.height = Math.round(image.height * echelle);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return new Promise((ok, ko) => canvas.toBlob((b) => (b ? ok(b) : ko(new Error("conversion"))), "image/png"));
}

export function LogoBoutique({
  boutiqueId,
  logoUrl,
  modifiable,
}: {
  boutiqueId: string;
  logoUrl: string | null;
  modifiable: boolean;
}) {
  const champ = useRef<HTMLInputElement>(null);
  const [etat, setEtat] = useState<EtatAction>(null);
  const [enCours, demarrer] = useTransition();

  function choisir(e: React.ChangeEvent<HTMLInputElement>) {
    const fichier = e.target.files?.[0];
    e.target.value = "";
    if (!fichier) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(fichier.type)) {
      setEtat({ erreur: "Choisissez une image PNG, JPG ou WebP." });
      return;
    }
    if (fichier.size > POIDS_MAX) {
      setEtat({ erreur: "L'image dépasse 5 Mo. Choisissez une image plus légère." });
      return;
    }
    demarrer(async () => {
      try {
        const png = await preparerImage(fichier);
        const chemin = `${boutiqueId}/logo-${Date.now()}.png`;
        const { error } = await createClient().storage.from("logos").upload(chemin, png, {
          contentType: "image/png",
          cacheControl: "31536000",
        });
        if (error) {
          setEtat({ erreur: "L'envoi du logo a échoué. Vérifiez votre connexion et réessayez." });
          return;
        }
        setEtat(await enregistrerLogo(chemin));
      } catch {
        setEtat({ erreur: "Cette image n'a pas pu être lue. Essayez une autre image." });
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-trait bg-beton">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt="Logo de la boutique" className="h-full w-full object-contain p-1" />
        ) : (
          <ImageUp size={28} className="text-gris" aria-hidden="true" />
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-[14px] text-gris">
          Affiché dans le menu et en haut des factures. PNG, JPG ou WebP, carré de préférence.
        </p>
        {modifiable ? (
          <div className="flex flex-wrap gap-2">
            <input ref={champ} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={choisir} tabIndex={-1} aria-hidden="true" />
            <Bouton type="button" variante="secondaire" disabled={enCours} onClick={() => champ.current?.click()}>
              {enCours ? "Envoi…" : logoUrl ? "Changer le logo" : "Ajouter un logo"}
            </Bouton>
            {logoUrl && (
              <Bouton
                type="button"
                variante="secondaire"
                disabled={enCours}
                onClick={() => demarrer(async () => setEtat(await supprimerLogo()))}
              >
                Retirer
              </Bouton>
            )}
          </div>
        ) : (
          <p className="text-[14px] text-gris">Seul le propriétaire peut changer le logo.</p>
        )}
        <Message etat={etat} />
      </div>
    </div>
  );
}
