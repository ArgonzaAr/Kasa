import { useCallback, useEffect, useState } from "react";
import { Share, Text, View } from "react-native";
import { espacio, radio } from "@kasa/compartido/tokens";
import { enlaceInvitacion, nombreRol } from "@kasa/compartido/dominio";
import { cancelarInvitacion, crearInvitacion, listarInvitacionesVigentes, type Invitacion } from "@kasa/compartido/datos";
import { Pantalla, AvisoError, Enlace } from "../../../componentes/Pantalla";
import { Boton } from "../../../componentes/Boton";
import { Segmentado } from "../../../componentes/Opciones";
import { supabase } from "../../../datos/supabase";
import { useFamilia } from "../../../datos/familia";
import { useTema, familia as fuente } from "../../../tema";

const hora = (d: Date) => d.toLocaleString("es-MX", { weekday: "long", hour: "numeric", minute: "2-digit" });

/** Invitar (RF-05): código de 6 caracteres que vence en 24 horas y sirve a una persona. */
export default function Invitar() {
  const { familia } = useFamilia();
  const { colores } = useTema();
  const [rol, setRol] = useState<"miembro" | "administrador">("miembro");
  const [nueva, setNueva] = useState<Invitacion | null>(null);
  const [vigentes, setVigentes] = useState<Invitacion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setVigentes(await listarInvitacionesVigentes(supabase));
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => void cargar(), [cargar]);

  async function crear() {
    setCargando(true);
    setError(null);
    try {
      setNueva(await crearInvitacion(supabase, rol));
      await cargar();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCargando(false);
    }
  }

  function compartir(i: Invitacion) {
    void Share.share({
      message: `Te invito a ${familia?.nombre ?? "nuestra familia"} en Kasa. Abre ${enlaceInvitacion(i.codigo)} o escribe el código ${i.codigo}. Vence en 24 horas.`,
    });
  }

  return (
    <Pantalla titulo="Invitar" subtitulo="El código sirve para una sola persona y vence en 24 horas. A un Menor se le crea su cuenta desde Mi familia.">
      <Segmentado etiqueta="Rol de la persona invitada" valor={rol} alCambiar={setRol}
        opciones={[{ valor: "miembro", texto: "Miembro" }, { valor: "administrador", texto: "Administrador" }]} />
      <AvisoError mensaje={error} />
      {nueva ? (
        <View style={{ backgroundColor: colores.azulClaro, borderRadius: radio.tarjeta, padding: espacio.xl, alignItems: "center", gap: espacio.s }}>
          <Text style={{ fontFamily: fuente.medio, fontSize: 15, color: colores.secundario }}>Código para {nombreRol[nueva.rol]}</Text>
          <Text accessibilityLabel={`Código ${nueva.codigo.split("").join(" ")}`} selectable
            style={{ fontFamily: fuente.negrita, fontSize: 40, letterSpacing: 6, color: colores.marcaTexto }}>{nueva.codigo}</Text>
          <Text style={{ fontFamily: fuente.normal, fontSize: 14, color: colores.secundario }}>Vence el {hora(nueva.venceEn)}</Text>
          <Boton texto="Compartir" alPresionar={() => compartir(nueva)} />
        </View>
      ) : (
        <Boton texto="Crear invitación" alPresionar={crear} cargando={cargando} />
      )}
      {vigentes.filter((v) => v.id !== nueva?.id).length > 0 ? (
        <View style={{ gap: espacio.s }}>
          <Text style={{ fontFamily: fuente.seminegrita, fontSize: 17, color: colores.tinta }}>Invitaciones vigentes</Text>
          {vigentes.filter((v) => v.id !== nueva?.id).map((v) => (
            <View key={v.id} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colores.superficie, borderRadius: radio.control, paddingLeft: espacio.l }}>
              <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.tinta }}>{v.codigo}, {nombreRol[v.rol]}</Text>
              <Enlace texto="Cancelar" alPresionar={() => cancelarInvitacion(supabase, v.id).then(cargar, (e) => setError(e.message))} />
            </View>
          ))}
        </View>
      ) : null}
      {nueva ? <Enlace texto="Crear otra invitación" alPresionar={() => setNueva(null)} /> : null}
    </Pantalla>
  );
}
