// The page is a Client Component, so its tab title lives here.
export const metadata = { title: "Classes & sections" };

export default function Layout({ children }: LayoutProps<"/sections">) {
  return children;
}
