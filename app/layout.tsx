import { AuthProvider } from "./context/AuthContext";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import "./globals.css";
import { Geist } from "next/font/google";
import QueryProvider from "./Providers/QueryProvider";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans", display: "swap" });

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={geist.variable}>
      <body className="app-shell bg-gray-50 font-sans text-gray-900 antialiased">
        <QueryProvider>
        <AuthProvider>
          {children}
          <ToastContainer position="bottom-center" autoClose={3000} />
        </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
