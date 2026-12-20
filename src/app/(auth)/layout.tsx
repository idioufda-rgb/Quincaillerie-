import type { ReactNode } from "react";
import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="mb-6 flex items-center gap-3">
        <Logo taille={40} />
        <span className="text-[22px] font-bold text-acier">Quincaillerie</span>
      </div>
      <div className="w-full max-w-sm rounded-xl border border-trait bg-white p-6">{children}</div>
    </main>
  );
}
