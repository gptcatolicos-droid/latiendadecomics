import Link from "next/link";
import { getSetting } from "@/lib/db";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Contacto",
  alternates: { canonical: "/contacto" },
};
export default async function Contact() {
  const phone = (await getSetting("whatsapp_number"))?.replace(/\D/g, "");
  return (
    <main className="help-shop">
      <Link href="/">← Tienda</Link>
      <h1>Contacto</h1>
      <p>
        ¿Buscas una edición o necesitas ayuda con un envío? Si ya compraste,
        incluye el número del pedido.
      </p>
      <p>
        <a href="mailto:superpoder@latiendadecomics.com">
          superpoder@latiendadecomics.com
        </a>
      </p>
      {phone && phone.length >= 8 && (
        <p>
          <a href={"https://wa.me/" + phone}>Escribir por WhatsApp</a>
        </p>
      )}
      <Link href="/mis-pedidos">Consultar mis pedidos</Link>
    </main>
  );
}
