/** Pictogramme : un écrou hexagonal, l'objet le plus simple d'une quincaillerie. */
export function Logo({ taille = 32, className = "" }: { taille?: number; className?: string }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <path d="M16 2.5 27.7 9.25v13.5L16 29.5 4.3 22.75V9.25Z" fill="#f2b705" />
      <circle cx="16" cy="16" r="5.2" fill="#16294a" />
    </svg>
  );
}
