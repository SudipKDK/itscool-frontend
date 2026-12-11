// The page is a Client Component, so its tab title lives here.
export const metadata = { title: "Notifications" };

export default function Layout({ children }: LayoutProps<"/notifications">) {
  return children;
}
