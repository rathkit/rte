import "./styles.css";

export const metadata = { title: "Rathkit RTE: Next.js starter" };

export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
