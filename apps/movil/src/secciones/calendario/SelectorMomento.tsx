import { useState } from "react";
import { Platform, View } from "react-native";
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { claveDia, claveHora, leerFecha, textoHora } from "@kasa/compartido/dominio";
import { Boton } from "../../componentes/Boton";
import { Campo } from "../../componentes/Campo";
import { HojaInferior } from "../../componentes/HojaInferior";
import { useTema } from "../../tema";
import { CampoElegir } from "./Piezas";

interface Props {
  etiqueta: string;
  modo: "fecha" | "hora";
  /** "2026-12-24" o "20:00"; vacío si no se ha elegido. */
  valor: string;
  /** Dónde abre el selector si aún no hay valor. Mismo formato. */
  sugerido: string;
  /** Último día que se puede elegir (solo fecha). */
  maximo?: Date;
  alCambiar: (valor: string) => void;
}

const aFecha = (modo: Props["modo"], valor: string) => (modo === "fecha" ? leerFecha(valor, "12:00") : leerFecha("2026-01-01", valor));
const esValida = (d: Date) => !Number.isNaN(d.getTime());

/**
 * Elige una fecha o una hora con el selector del sistema: diálogo en Android, hoja inferior
 * en iOS. El selector no existe en la vista web de Expo; ahí se escribe.
 */
export function SelectorMomento({ etiqueta, modo, valor, sugerido, maximo, alCambiar }: Props) {
  const { modo: tema, colores } = useTema();
  const [enHoja, setEnHoja] = useState<Date | null>(null);
  const mode = modo === "fecha" ? "date" : "time";
  const actual = aFecha(modo, valor);
  const aTexto = (d: Date) => (modo === "fecha" ? claveDia(d) : claveHora(d));

  if (Platform.OS === "web") {
    return (
      <View style={{ flexGrow: 1, flexBasis: 140 }}>
        <Campo etiqueta={etiqueta} value={valor} placeholder={modo === "fecha" ? "AAAA-MM-DD" : "HH:MM"} onChangeText={alCambiar} />
      </View>
    );
  }

  function abrir() {
    const propuesta = esValida(actual) ? actual : aFecha(modo, sugerido);
    const inicial = esValida(propuesta) ? propuesta : new Date();
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({ value: inicial, mode, firstDayOfWeek: 0, maximumDate: maximo, onValueChange: (_e, d) => alCambiar(aTexto(d)) });
    } else setEnHoja(inicial);
  }

  const texto = !esValida(actual) ? "" : modo === "hora" ? textoHora(actual)
    : actual.toLocaleDateString("es-MX", {
      weekday: "short", day: "numeric", month: "short", ...(actual.getFullYear() !== new Date().getFullYear() ? { year: "numeric" } : {}),
    });

  return (
    <>
      <CampoElegir etiqueta={etiqueta} valor={texto} vacio="Sin elegir" alPresionar={abrir} />
      {enHoja ? (
        <HojaInferior abierta alCerrar={() => setEnHoja(null)} titulo={etiqueta}>
          <DateTimePicker value={enHoja} mode={mode} maximumDate={maximo} display={modo === "fecha" ? "inline" : "spinner"} locale="es-MX"
            themeVariant={tema === "oscuro" ? "dark" : "light"} accentColor={colores.marcaTexto} onValueChange={(_e, d) => setEnHoja(d)} />
          <Boton texto="Listo" alPresionar={() => {
            alCambiar(aTexto(enHoja));
            setEnHoja(null);
          }} />
        </HojaInferior>
      ) : null}
    </>
  );
}
