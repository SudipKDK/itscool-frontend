// The page is a Client Component, so its tab title lives here.
export const metadata = { title: "School" };

export default function Layout({ children }: LayoutProps<"/platform/schools/[id]">) {
  return children;
}
