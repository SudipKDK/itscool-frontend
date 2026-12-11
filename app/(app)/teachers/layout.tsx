// The page is a Client Component, so its tab title lives here.
export const metadata = { title: "Staff" };

export default function Layout({ children }: LayoutProps<"/teachers">) {
  return children;
}
