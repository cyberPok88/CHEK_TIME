import { redirect } from "next/navigation"

/**
 * RAIZ — la puerta de entrada.
 *
 * ⚠️ No renderiza nada. Con sesion, el PROXY ya mando a /dashboard antes de que
 * este codigo se ejecute (Parte 1): aqui solo se llega sin sesion, y entonces la
 * respuesta correcta es el login.
 *
 * ⚠️ La pagina de demos de la Guia 0.1 vivia aqui. Se mudo a /verificacion — un
 * sitio que se puede ensenar sin una sesion y que no compite con la entrada del
 * producto.
 */
export default function RaizPage() {
  redirect("/login")
}