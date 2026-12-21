import { ArrowLeftRight, Boxes, House, ReceiptText, Settings, UserCog, Users, Wallet } from "lucide-react";

/** Liens de navigation, partagés entre la barre latérale, la barre du bas et la page « Plus ». */
export const LIENS_PRINCIPAUX = [
  { href: "/", label: "Accueil", icone: House },
  { href: "/produits", label: "Produits", icone: Boxes },
  { href: "/ventes", label: "Ventes", icone: ReceiptText },
];

export const LIENS_SECONDAIRES = [
  { href: "/clients", label: "Clients", icone: Users },
  { href: "/depenses", label: "Dépenses", icone: Wallet },
  { href: "/mouvements", label: "Mouvements de stock", icone: ArrowLeftRight },
  { href: "/equipe", label: "Équipe", icone: UserCog },
  { href: "/parametres", label: "Ma boutique", icone: Settings },
];
