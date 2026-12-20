"use client";

import dynamic from "next/dynamic";

/** La caisse lit le panier enregistré dans le navigateur : elle n'est rendue que côté client. */
export const CaisseClient = dynamic(() => import("./caisse").then((m) => m.Caisse), {
  ssr: false,
  loading: () => <p className="py-10 text-center text-gris">Ouverture de la caisse…</p>,
});
