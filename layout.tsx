import "./globals.css";
export const metadata = { title: "Motionly – AI video from ideas and images" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
