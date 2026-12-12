// The page is a Client Component, so its tab title lives here.
export const metadata = { title: "Create account" };

export default function Layout({ children }: LayoutProps<"/register">) {
  return children;
}
