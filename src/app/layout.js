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
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var entries = performance.getEntriesByType('navigation');
                  if (entries.length > 0 && entries[0].type === 'back_forward') {
                    window.location.reload();
                  }
                } catch (e) {}
              })();
            `
          }}
        />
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
