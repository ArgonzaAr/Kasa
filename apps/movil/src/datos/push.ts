/**
 * Avisos al teléfono (SPEC 05) con expo-notifications. El permiso se pide en contexto
 * (después de guardar un evento con "Avísame" o al prender un aviso), nunca al abrir la app. El token de Expo se
 * registra en la base con `registrar_dispositivo` y se borra al cerrar sesión.
 * En Expo Go de Android no hay push: hace falta el APK de prueba (desarrollo).
 */
import { useEffect } from "react";
import { AppState, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { router, type Href } from "expo-router";
import { olvidarDispositivo, registrarDispositivo } from "@kasa/compartido/datos";
import { rutaDeAviso } from "@kasa/compartido/dominio";
import { supabase } from "./supabase";

/** Canal de Android de los avisos; la función avisos manda `channelId: "kasa"`. */
export const CANAL = "kasa";
const CLAVE_TOKEN = "kasa.push.token";

// Con la app abierta, el aviso también se muestra arriba.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export type EstadoPermiso = "concedido" | "negado" | "sin-preguntar" | "no-disponible";

/** ¿Este aparato puede recibir push? (Un simulador de Android sin Google Play no.) */
const disponible = () => Device.isDevice && Platform.OS !== "web";

async function prepararCanal() {
  if (Platform.OS !== "android") return;
  // En Android 13+ el canal debe existir antes de pedir el token, o no aparece el permiso.
  await Notifications.setNotificationChannelAsync(CANAL, {
    name: "Avisos de Kasa",
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
  });
}

function concedido(p: Notifications.NotificationPermissionsStatus): boolean {
  if (Platform.OS === "ios") {
    const s = p.ios?.status;
    return s === Notifications.IosAuthorizationStatus.AUTHORIZED || s === Notifications.IosAuthorizationStatus.PROVISIONAL;
  }
  return p.granted;
}

/** Cómo está el permiso del sistema, sin preguntar. */
export async function estadoPermiso(): Promise<EstadoPermiso> {
  if (!disponible()) return "no-disponible";
  const p = await Notifications.getPermissionsAsync();
  if (concedido(p)) return "concedido";
  return p.canAskAgain ? "sin-preguntar" : "negado";
}

let enCurso: Promise<void> | null = null;

/** Registra el token de este teléfono para quien tiene la sesión. De uno en uno: si ya hay uno en curso, se reutiliza. */
function registrar(): Promise<void> {
  enCurso ??= registrarAhora().finally(() => {
    enCurso = null;
  });
  return enCurso;
}

async function registrarAhora(): Promise<void> {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) throw new Error("Falta el projectId de EAS");
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  await registrarDispositivo(supabase, token, Platform.OS === "ios" ? "ios" : "android");
  await AsyncStorage.setItem(CLAVE_TOKEN, token);
}

/**
 * Pide el permiso (si hace falta) y registra el teléfono. Se llama después de guardar un
 * evento con "Avísame" (no mientras se llena el formulario, SPEC 06) o al prender un aviso. Nunca lanza: devuelve cómo quedó para que la pantalla lo explique.
 */
export async function activarAvisos(): Promise<EstadoPermiso> {
  try {
    if (!disponible()) return "no-disponible";
    await prepararCanal();
    let p = await Notifications.getPermissionsAsync();
    if (!concedido(p) && p.canAskAgain) p = await Notifications.requestPermissionsAsync();
    if (!concedido(p)) return "negado";
    await registrar();
    return "concedido";
  } catch (e) {
    console.warn("[push] no se pudo activar:", (e as Error).message);
    return (await estadoPermiso().catch(() => "no-disponible" as const));
  }
}

/** Al cerrar sesión: este teléfono deja de recibir los avisos de esa persona. */
export async function olvidarEsteTelefono(): Promise<void> {
  const token = await AsyncStorage.getItem(CLAVE_TOKEN);
  if (!token) return;
  try {
    await olvidarDispositivo(supabase, token);
  } catch {
    // Si no se pudo, el siguiente que entre en este teléfono lo reasigna al registrarse.
  }
  await AsyncStorage.removeItem(CLAVE_TOKEN);
}

function abrir(respuesta: Notifications.NotificationResponse | null | undefined) {
  if (!respuesta || respuesta.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
  const ruta = rutaDeAviso(respuesta.notification.request.content.data);
  void Notifications.clearLastNotificationResponseAsync();
  if (ruta) router.push(ruta as Href);
}

/**
 * Dentro de la app con sesión y familia: si ya hay permiso, mantiene el token al día (al
 * entrar, al volver a primer plano y si el sistema lo cambia), y al tocar un aviso abre su
 * pantalla, también si la app estaba cerrada.
 */
export function useAvisosDelTelefono() {
  const ultima = Notifications.useLastNotificationResponse();
  useEffect(() => {
    abrir(ultima);
  }, [ultima]);

  useEffect(() => {
    if (!disponible()) return;
    const alDia = () => {
      void estadoPermiso().then((e) => (e === "concedido" ? prepararCanal().then(registrar) : undefined)).catch(() => {});
    };
    alDia();
    const cambioToken = Notifications.addPushTokenListener(alDia);
    const app = AppState.addEventListener("change", (estado) => {
      if (estado === "active") alDia();
    });
    return () => {
      cambioToken.remove();
      app.remove();
    };
  }, []);
}
