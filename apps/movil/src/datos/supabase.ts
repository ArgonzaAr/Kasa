import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState, Platform } from "react-native";
import { crearCliente } from "@kasa/compartido/db";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const llave = process.env.EXPO_PUBLIC_SUPABASE_KEY;
if (!url || !llave) throw new Error("Faltan EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_KEY (ver .env.development)");

export const supabase = crearCliente({
  url,
  llavePublica: llave,
  almacenamiento: Platform.OS === "web" ? undefined : AsyncStorage,
});

// Renueva la sesión solo mientras la app está en primer plano.
if (Platform.OS !== "web") {
  AppState.addEventListener("change", (estado) => {
    if (estado === "active") supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
