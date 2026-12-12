// The page is a Client Component, so its tab title lives here.
export const metadata = { title: "Dashboard" };

export default function Layout({ children }: LayoutProps<"/dashboard">) {
  return children;
}
