import "./globals.css";
import { AppProvider } from "@/context/AppContext";
import { EditorProvider } from "@/context/EditorContext";

export const metadata = {
  title: "SRT All-in-One Translator",
  description: "Upload, edit, translate (English → Myanmar), review, and download SRT subtitle files using AI.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <script src="https://accounts.google.com/gsi/client" async defer></script>
      </head>
      <body>
        <AppProvider>
          <EditorProvider>
            {children}
          </EditorProvider>
        </AppProvider>
      </body>
    </html>
  );
}
