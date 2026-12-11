// The page is a Client Component, so its tab title lives here.
export const metadata = { title: "Members & roles" };

export default function Layout({ children }: LayoutProps<"/members">) {
  return children;
}
