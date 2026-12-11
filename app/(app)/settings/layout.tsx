// The page is a Client Component, so its tab title lives here.
export const metadata = { title: "Settings" };

export default function Layout({ children }: LayoutProps<"/settings">) {
  return children;
}
