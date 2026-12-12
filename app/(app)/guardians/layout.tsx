// The page is a Client Component, so its tab title lives here.
export const metadata = { title: "Guardians" };

export default function Layout({ children }: LayoutProps<"/guardians">) {
  return children;
}
