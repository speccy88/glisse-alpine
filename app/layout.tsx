import type { ReactNode } from "react";
export default function SiteLayout({ children }: { children: ReactNode }) {
  return <html lang="fr-CA"><body>{children}</body></html>;
}
