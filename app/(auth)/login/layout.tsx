// The page is a Client Component, so its tab title lives here.
export const metadata = { title: "Sign in" };

export default function Layout({ children }: LayoutProps<"/login">) {
  return children;
}
