// The page is a Client Component, so its tab title lives here.
export const metadata = { title: "Timetable" };

export default function Layout({ children }: LayoutProps<"/timetable">) {
  return children;
}
