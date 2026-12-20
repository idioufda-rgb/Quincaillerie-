import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { LIBELLE_STATUT, niveauStock, quantite } from "@/lib/format";

/* ---------- Boutons ---------- */

const base =
  "inline-flex items-center justify-center gap-2 rounded-lg px-4 min-h-11 font-semibold text-[15px] transition-colors disabled:opacity-50 disabled:pointer-events-none";

export const styleBouton = {
  principal: `${base} bg-bleu text-white hover:bg-bleu-fonce`,
  secondaire: `${base} bg-white text-bleu border border-trait hover:border-bleu`,
  danger: `${base} bg-white text-danger border border-trait hover:border-danger`,
  discret: `${base} text-bleu hover:bg-bleu-pale`,
};

type Variante = keyof typeof styleBouton;

export function Bouton({
  variante = "principal",
  className = "",
  ...props
}: ComponentProps<"button"> & { variante?: Variante }) {
  return <button className={`${styleBouton[variante]} ${className}`} {...props} />;
}

export function LienBouton({
  variante = "principal",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variante?: Variante }) {
  return <Link className={`${styleBouton[variante]} ${className}`} {...props} />;
}

/* ---------- Mise en page ---------- */

export function EnTete({ titre, sousTitre, actions }: { titre: string; sousTitre?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[26px] font-bold leading-tight text-acier">{titre}</h1>
        {sousTitre && <p className="mt-1 text-gris">{sousTitre}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panneau({ titre, actions, children, className = "" }: {
  titre?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-xl border border-trait bg-white ${className}`}>
      {titre && (
        <div className="flex items-center justify-between gap-2 border-b border-trait px-4 py-3">
          <h2 className="text-[17px] font-semibold text-acier">{titre}</h2>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Vide({ titre, texte, action }: { titre: string; texte?: string; action?: ReactNode }) {
  return (
    <div className="px-5 py-10 text-center">
      <p className="font-semibold text-encre">{titre}</p>
      {texte && <p className="mx-auto mt-1 max-w-sm text-gris">{texte}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* ---------- Formulaires ---------- */

export function Champ({ label, aide, children }: { label: string; aide?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[14px] font-medium text-encre">{label}</span>
      {children}
      {aide && <span className="mt-1 block text-[13px] text-gris">{aide}</span>}
    </label>
  );
}

export const styleInput =
  "block w-full min-h-11 rounded-lg border border-trait bg-white px-3 text-[16px] text-encre placeholder:text-gris/70 focus:border-bleu focus:outline-none focus:ring-2 focus:ring-bleu/20";

export function Saisie(props: ComponentProps<"input">) {
  return <input {...props} className={`${styleInput} ${props.className ?? ""}`} />;
}

export function Liste(props: ComponentProps<"select">) {
  return <select {...props} className={`${styleInput} ${props.className ?? ""}`} />;
}

export function Message({ etat }: { etat: { erreur?: string; ok?: string } | null }) {
  if (!etat) return null;
  if (etat.erreur)
    return (
      <p role="alert" className="rounded-lg bg-danger-pale px-3 py-2 text-[14px] text-danger">
        {etat.erreur}
      </p>
    );
  if (etat.ok)
    return (
      <p role="status" className="rounded-lg bg-ok-pale px-3 py-2 text-[14px] text-ok">
        {etat.ok}
      </p>
    );
  return null;
}

/* ---------- Étiquettes ---------- */

const tons = {
  ok: "bg-ok-pale text-ok",
  alerte: "bg-alerte-pale text-alerte",
  danger: "bg-danger-pale text-danger",
  neutre: "bg-beton text-gris",
};

export function Etiquette({ ton, children }: { ton: keyof typeof tons; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-[13px] font-medium whitespace-nowrap ${tons[ton]}`}>
      {children}
    </span>
  );
}

export function EtiquetteStatut({ statut }: { statut: string }) {
  const ton = statut === "payee" ? "ok" : statut === "annulee" ? "neutre" : statut === "partielle" ? "alerte" : "danger";
  return <Etiquette ton={ton}>{LIBELLE_STATUT[statut] ?? statut}</Etiquette>;
}

export function EtiquetteStock({ stock, seuil, unite }: { stock: number; seuil: number; unite: string }) {
  const n = niveauStock(Number(stock), Number(seuil));
  const ton = n === "normal" ? "ok" : n === "faible" ? "alerte" : "danger";
  return (
    <Etiquette ton={ton}>
      <span className="chiffres">{quantite(stock)}</span>&nbsp;{unite}
    </Etiquette>
  );
}
