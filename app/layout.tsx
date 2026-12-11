import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "QuizPlug",
  description: "Your Claude writes the quiz. QuizPlug runs the class.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="top">
          <a href="/" className="logo">Quiz<span>Plug</span></a>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
