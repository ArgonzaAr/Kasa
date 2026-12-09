import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { mensajeErrorAcceso } from "@kasa/compartido/dominio";
import { Pantalla, AvisoError } from "../../componentes/Pantalla";
import { Boton } from "../../componentes/Boton";
import { supabase } from "../../datos/supabase";

/** Llega desde la liga de confirmación de correo (kasa://confirmado?code=...). */
export default function Confirmado() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const [estado, setEstado] = useState<"cargando" | "listo" | "error">("cargando");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!code) {
      setEstado("error");
      return setError("La liga no es válida. Entra con tu correo y contraseña.");
    }
    supabase.auth.exchangeCodeForSession(code).then(({ error: err }) => {
      if (err) {
        setEstado("error");
        setError(mensajeErrorAcceso(err));
      } else setEstado("listo");
    });
  }, [code]);

  return (
    <Pantalla atras={false} titulo={estado === "listo" ? "Correo confirmado" : "Confirmando tu correo"}
      subtitulo={estado === "listo" ? "Tu cuenta está lista. Ahora crea tu familia o únete a una." : undefined}>
      <AvisoError mensaje={error} />
      <Boton texto={estado === "error" ? "Ir a entrar" : "Continuar"} cargando={estado === "cargando"}
        alPresionar={() => router.replace(estado === "error" ? "/entrar" : "/inicio")} />
    </Pantalla>
  );
}
