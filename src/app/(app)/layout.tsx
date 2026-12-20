import type { ReactNode } from "react";
import { Navigation } from "@/components/navigation";
import { getContexte } from "@/lib/contexte";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const { boutique } = await getContexte();

  return (
    <>
      <Navigation nomBoutique={boutique.nom} />
      <div className="lg:pl-60 print:pl-0">
        <main className="mx-auto max-w-6xl px-4 pt-6 pb-28 lg:px-8 lg:pb-10 print:p-0">{children}</main>
      </div>
    </>
  );
}
