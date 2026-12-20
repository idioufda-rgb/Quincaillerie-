"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus, Search, Trash2, UserPlus } from "lucide-react";
import { fcfa, lireNombre, quantite } from "@/lib/format";
import { MODES_PAIEMENT, type ModePaiement } from "@/lib/types";
import { Bouton, Champ, Saisie, styleInput } from "@/components/ui";
import { creerClientRapide, creerVente } from "./actions";

export type ProduitCaisse = {
  id: string;
  nom: string;
  reference: string;
  code_barre: string;
  unite: string;
  prix_detail: number;
  prix_gros: number;
  stock: number;
};
export type ClientCaisse = { id: string; nom: string; prenom: string; telephone: string };

type Ligne = { produitId: string; quantite: string; gros: boolean };

const sansAccents = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function Caisse({
  boutiqueId,
  produits,
  clients: clientsInitiaux,
}: {
  boutiqueId: string;
  produits: ProduitCaisse[];
  clients: ClientCaisse[];
}) {
  const router = useRouter();
  const cle = `quinc_panier_${boutiqueId}`;
  const [recherche, setRecherche] = useState("");
  // Le panier survit à un rechargement de la page (composant rendu côté navigateur uniquement)
  const [lignes, setLignes] = useState<Ligne[]>(() => {
    try {
      const brut = localStorage.getItem(cle);
      return brut ? (JSON.parse(brut) as Ligne[]) : [];
    } catch {
      return [];
    }
  });
  const [remise, setRemise] = useState("");
  const [clients, setClients] = useState(clientsInitiaux);
  const [clientId, setClientId] = useState("");
  const [mode, setMode] = useState<ModePaiement>("Espèces");
  const [credit, setCredit] = useState(false);
  const [recu, setRecu] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [onglet, setOnglet] = useState<"produits" | "panier">("produits");
  const [nouveauClient, setNouveauClient] = useState(false);
  const [enCours, demarrer] = useTransition();

  useEffect(() => {
    try {
      localStorage.setItem(cle, JSON.stringify(lignes));
    } catch {}
  }, [cle, lignes]);

  const parId = useMemo(() => new Map(produits.map((p) => [p.id, p])), [produits]);

  const resultats = useMemo(() => {
    const r = sansAccents(recherche.trim());
    const liste = r
      ? produits.filter((p) => sansAccents(`${p.nom} ${p.reference} ${p.code_barre}`).includes(r))
      : produits;
    return liste.slice(0, 40);
  }, [produits, recherche]);

  const detail = lignes
    .map((l) => {
      const p = parId.get(l.produitId);
      if (!p) return null;
      const q = lireNombre(l.quantite);
      const prix = l.gros ? p.prix_gros : p.prix_detail;
      return { ...l, p, q, prix, total: Math.round(q * prix) };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const sousTotal = detail.reduce((s, l) => s + l.total, 0);
  const remiseN = Math.min(Math.max(0, Math.round(lireNombre(remise))), sousTotal);
  const total = sousTotal - remiseN;
  const recuN = recu === "" ? total : Math.max(0, Math.round(lireNombre(recu)));
  const paye = Math.min(recuN, total);
  const monnaie = !credit && mode === "Espèces" && recuN > total ? recuN - total : 0;
  const reste = total - paye;
  const stockInsuffisant = detail.find((l) => l.q > l.p.stock);

  function ajouter(p: ProduitCaisse) {
    setErreur(null);
    setLignes((ls) => {
      const i = ls.findIndex((l) => l.produitId === p.id);
      if (i >= 0) {
        const copie = [...ls];
        copie[i] = { ...copie[i], quantite: String(lireNombre(copie[i].quantite) + 1) };
        return copie;
      }
      return [...ls, { produitId: p.id, quantite: "1", gros: false }];
    });
  }

  function modifier(id: string, changement: Partial<Ligne>) {
    setLignes((ls) => ls.map((l) => (l.produitId === id ? { ...l, ...changement } : l)));
  }

  function retirer(id: string) {
    setLignes((ls) => ls.filter((l) => l.produitId !== id));
  }

  function viderPanier() {
    setLignes([]);
    setRemise("");
    setRecu("");
    setCredit(false);
    setClientId("");
  }

  function encaisser() {
    setErreur(null);
    if (!detail.length) return setErreur("Le panier est vide.");
    if (detail.some((l) => l.q <= 0)) return setErreur("Chaque quantité doit être supérieure à 0.");
    if (stockInsuffisant)
      return setErreur(`Stock insuffisant pour ${stockInsuffisant.p.nom} (disponible : ${quantite(stockInsuffisant.p.stock)} ${stockInsuffisant.p.unite}).`);
    if (reste > 0 && !clientId) return setErreur("Choisissez un client : la vente n'est pas payée en totalité.");

    demarrer(async () => {
      const r = await creerVente({
        client_id: clientId || null,
        lignes: detail.map((l) => ({ produit_id: l.p.id, quantite: l.q, prix_unitaire: l.prix })),
        remise: remiseN,
        montant_paye: paye,
        mode,
      });
      if (r.erreur) return setErreur(r.erreur);
      viderPanier();
      try {
        localStorage.removeItem(cle);
      } catch {}
      router.push(`/ventes/${r.id}?nouvelle=1`);
    });
  }

  const nbArticles = detail.length;

  return (
    <>
      <div className="mb-4 flex items-end justify-between gap-3">
        <h1 className="text-[26px] font-bold leading-tight text-acier">Caisse</h1>
        {nbArticles > 0 && (
          <button type="button" onClick={viderPanier} className="text-[14px] font-medium text-danger">
            Vider le panier
          </button>
        )}
      </div>

      {/* Onglets téléphone */}
      <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg border border-trait bg-white p-1 lg:hidden">
        {(["produits", "panier"] as const).map((o) => (
          <button
            key={o}
            type="button"
            onClick={() => setOnglet(o)}
            className={`rounded-md py-2 text-[15px] ${onglet === o ? "bg-acier font-semibold text-white" : "text-gris"}`}
          >
            {o === "produits" ? "Produits" : `Panier (${nbArticles})`}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_420px]">
        {/* ---------- Produits ---------- */}
        <section aria-label="Produits" className={`${onglet === "produits" ? "" : "hidden"} pb-16 lg:block lg:pb-0`}>
          <label className="relative mb-3 block">
            <span className="sr-only">Rechercher un produit</span>
            <Search size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-gris" aria-hidden="true" />
            <input
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                const v = recherche.trim().toLowerCase();
                const exact = produits.find((p) => p.code_barre.toLowerCase() === v || p.reference.toLowerCase() === v);
                const cible = exact ?? (resultats.length === 1 ? resultats[0] : null);
                if (cible) {
                  ajouter(cible);
                  setRecherche("");
                }
              }}
              placeholder="Nom, référence ou code-barres"
              className={`${styleInput} pl-10`}
              autoFocus
            />
          </label>

          <div className="overflow-hidden rounded-xl border border-trait bg-white">
            {resultats.length === 0 ? (
              <p className="px-4 py-8 text-center text-gris">
                {produits.length === 0 ? "Ajoutez d'abord des produits au catalogue." : "Aucun produit ne correspond."}
              </p>
            ) : (
              <ul className="divide-y divide-trait">
                {resultats.map((p) => {
                  const dansPanier = lignes.find((l) => l.produitId === p.id);
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => ajouter(p)}
                        disabled={p.stock <= 0}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-bleu-pale disabled:opacity-45"
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{p.nom}</span>
                          <span className="chiffres text-[13px] text-gris">
                            {p.stock <= 0 ? "Rupture de stock" : `${quantite(p.stock)} ${p.unite.toLowerCase()} en stock`}
                            {dansPanier && <span className="font-semibold text-bleu">, {dansPanier.quantite} au panier</span>}
                          </span>
                        </span>
                        <span className="chiffres shrink-0 font-semibold">{fcfa(p.prix_detail)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Téléphone : rappel du panier au-dessus de la barre de navigation */}
          {nbArticles > 0 && (
            <button
              type="button"
              onClick={() => setOnglet("panier")}
              className="chiffres fixed inset-x-3 bottom-[calc(92px+env(safe-area-inset-bottom))] z-10 flex items-center justify-between rounded-xl bg-acier px-4 py-3 text-white shadow-lg lg:hidden"
            >
              <span>
                {nbArticles} article{nbArticles > 1 ? "s" : ""}, <strong>{fcfa(total)}</strong>
              </span>
              <span className="font-semibold text-jaune">Voir le panier</span>
            </button>
          )}
        </section>

        {/* ---------- Panier et encaissement ---------- */}
        <section
          aria-label="Panier"
          className={`${onglet === "panier" ? "" : "hidden"} rounded-xl border border-trait bg-white lg:sticky lg:top-6 lg:block`}
        >
          {detail.length === 0 ? (
            <p className="px-5 py-10 text-center text-gris">
              Le panier est vide. Touchez un produit pour l&apos;ajouter.
            </p>
          ) : (
            <ul className="divide-y divide-trait">
              {detail.map((l) => (
                <li key={l.produitId} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium">{l.p.nom}</span>
                    <button type="button" onClick={() => retirer(l.produitId)} aria-label={`Retirer ${l.p.nom}`} className="shrink-0 p-1 text-gris hover:text-danger">
                      <Trash2 size={18} />
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center">
                      <button
                        type="button"
                        aria-label="Diminuer"
                        onClick={() => modifier(l.produitId, { quantite: String(Math.max(0, l.q - 1)) })}
                        className="flex h-10 w-10 items-center justify-center rounded-l-lg border border-trait"
                      >
                        <Minus size={16} />
                      </button>
                      <input
                        value={l.quantite}
                        onChange={(e) => modifier(l.produitId, { quantite: e.target.value })}
                        inputMode="decimal"
                        aria-label={`Quantité (${l.p.unite})`}
                        className="chiffres h-10 w-16 border-y border-trait text-center text-[16px]"
                      />
                      <button
                        type="button"
                        aria-label="Augmenter"
                        onClick={() => modifier(l.produitId, { quantite: String(l.q + 1) })}
                        className="flex h-10 w-10 items-center justify-center rounded-r-lg border border-trait"
                      >
                        <Plus size={16} />
                      </button>
                      <span className="ml-2 text-[13px] text-gris">{l.p.unite.toLowerCase()}</span>
                    </div>
                    <span className="chiffres font-semibold">{fcfa(l.total)}</span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2 text-[13px]">
                    {l.p.prix_gros > 0 && l.p.prix_gros !== l.p.prix_detail ? (
                      <label className="flex items-center gap-1.5 text-gris">
                        <input type="checkbox" checked={l.gros} onChange={(e) => modifier(l.produitId, { gros: e.target.checked })} />
                        Prix de gros ({fcfa(l.p.prix_gros)})
                      </label>
                    ) : (
                      <span className="chiffres text-gris">{fcfa(l.prix)} / {l.p.unite.toLowerCase()}</span>
                    )}
                    {l.q > l.p.stock && <span className="font-medium text-danger">Stock : {quantite(l.p.stock)}</span>}
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="space-y-4 border-t border-trait px-4 py-4">
            <div className="chiffres flex items-center justify-between">
              <span className="text-gris">Sous-total</span>
              <span>{fcfa(sousTotal)}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="remise" className="text-gris">
                Remise (FCFA)
              </label>
              <input
                id="remise"
                value={remise}
                onChange={(e) => setRemise(e.target.value)}
                inputMode="numeric"
                placeholder="0"
                className="chiffres h-10 w-32 rounded-lg border border-trait px-3 text-right text-[16px]"
              />
            </div>
          </div>

          {/* Le montant à encaisser : l'élément jaune de la caisse */}
          <div className="chiffres flex items-baseline justify-between gap-3 bg-jaune px-4 py-3 text-acier">
            <span className="font-semibold">Total à payer</span>
            <span className="text-[28px] font-bold">{fcfa(total)}</span>
          </div>

          <div className="space-y-4 px-4 py-4">
            <div>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Champ label="Client">
                    <select value={clientId} onChange={(e) => setClientId(e.target.value)} className={styleInput}>
                      <option value="">Client comptoir</option>
                      {clients.map((c) => (
                        <option key={c.id} value={c.id}>
                          {`${c.prenom} ${c.nom}`.trim()}
                          {c.telephone ? ` (${c.telephone})` : ""}
                        </option>
                      ))}
                    </select>
                  </Champ>
                </div>
                <button
                  type="button"
                  onClick={() => setNouveauClient(!nouveauClient)}
                  aria-label="Nouveau client"
                  aria-expanded={nouveauClient}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-trait text-bleu hover:border-bleu"
                >
                  <UserPlus size={20} />
                </button>
              </div>
              {nouveauClient && (
                <NouveauClient
                  onCree={(c) => {
                    setClients((cs) => [...cs, c].sort((a, b) => a.nom.localeCompare(b.nom)));
                    setClientId(c.id);
                    setNouveauClient(false);
                  }}
                />
              )}
            </div>

            <fieldset>
              <legend className="mb-1 text-[14px] font-medium">Mode de paiement</legend>
              <div className="flex flex-wrap gap-1.5">
                {MODES_PAIEMENT.map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={mode === m}
                    onClick={() => setMode(m)}
                    className={`min-h-10 rounded-lg border px-3 text-[14px] ${
                      mode === m ? "border-acier bg-acier font-semibold text-white" : "border-trait text-encre hover:border-acier"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </fieldset>

            <label className="flex items-center gap-2 text-[14px]">
              <input
                type="checkbox"
                checked={credit}
                onChange={(e) => {
                  setCredit(e.target.checked);
                  setRecu(e.target.checked ? "0" : "");
                }}
              />
              Vente à crédit ou paiement partiel
            </label>

            {(credit || mode === "Espèces") && (
              <Champ label={credit ? "Montant payé maintenant (FCFA)" : "Montant reçu (FCFA)"}>
                <Saisie
                  value={recu}
                  onChange={(e) => setRecu(e.target.value)}
                  inputMode="numeric"
                  placeholder={String(total)}
                  className="chiffres"
                />
              </Champ>
            )}

            {monnaie > 0 && (
              <p className="chiffres flex justify-between rounded-lg bg-ok-pale px-3 py-2 font-semibold text-ok">
                <span>Monnaie à rendre</span>
                <span>{fcfa(monnaie)}</span>
              </p>
            )}
            {reste > 0 && detail.length > 0 && (
              <p className="chiffres flex justify-between rounded-lg bg-jaune-pale px-3 py-2 font-semibold text-acier">
                <span>Reste à payer (crédit)</span>
                <span>{fcfa(reste)}</span>
              </p>
            )}

            {erreur && (
              <p role="alert" className="rounded-lg bg-danger-pale px-3 py-2 text-[14px] text-danger">
                {erreur}
              </p>
            )}

            <Bouton type="button" onClick={encaisser} disabled={enCours || detail.length === 0} className="min-h-12 w-full text-[16px]">
              {enCours ? "Enregistrement…" : reste > 0 ? "Valider la vente à crédit" : `Encaisser ${fcfa(total)}`}
            </Bouton>
          </div>
        </section>
      </div>
    </>
  );
}

function NouveauClient({ onCree }: { onCree: (c: ClientCaisse) => void }) {
  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [telephone, setTelephone] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  return (
    <div className="mt-2 space-y-2 rounded-lg border border-trait bg-beton/50 p-3">
      <div className="grid grid-cols-2 gap-2">
        <Saisie value={prenom} onChange={(e) => setPrenom(e.target.value)} placeholder="Prénom" aria-label="Prénom" />
        <Saisie value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Nom" aria-label="Nom" />
      </div>
      <Saisie value={telephone} onChange={(e) => setTelephone(e.target.value)} placeholder="Téléphone" aria-label="Téléphone" inputMode="tel" />
      {erreur && <p className="text-[13px] text-danger">{erreur}</p>}
      <Bouton
        type="button"
        variante="secondaire"
        className="w-full"
        disabled={enCours}
        onClick={() =>
          demarrer(async () => {
            const r = await creerClientRapide({ nom, prenom, telephone });
            if (r.erreur || !r.client) return setErreur(r.erreur ?? "Erreur");
            onCree(r.client);
          })
        }
      >
        {enCours ? "Ajout…" : "Ajouter ce client"}
      </Bouton>
    </div>
  );
}
