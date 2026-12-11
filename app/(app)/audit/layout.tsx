// The page is a Client Component, so its tab title lives here.
export const metadata = { title: "Audit log" };

export default function Layout({ children }: LayoutProps<"/audit">) {
  return children;
}
