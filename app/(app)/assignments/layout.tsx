// The page is a Client Component, so its tab title lives here.
export const metadata = { title: "Homework" };

export default function Layout({ children }: LayoutProps<"/assignments">) {
  return children;
}
