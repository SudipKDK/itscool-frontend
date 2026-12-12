// The page is a Client Component, so its tab title lives here.
export const metadata = { title: "My classes" };

export default function Layout({ children }: LayoutProps<"/my-classes">) {
  return children;
}
