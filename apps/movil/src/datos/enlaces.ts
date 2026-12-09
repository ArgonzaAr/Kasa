import * as Linking from "expo-linking";

/** Liga de regreso a la app desde los correos de Supabase (esquema kasa://). */
export const enlaceApp = (ruta: string) => Linking.createURL(ruta);
