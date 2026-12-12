// The page is a Client Component, so its tab title lives here.
export const metadata = { title: "Enrollments" };

export default function Layout({ children }: LayoutProps<"/enrollments">) {
  return children;
}
