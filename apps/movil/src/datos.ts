import AsyncStorage from "@react-native-async-storage/async-storage";
import { crearCliente } from "@jaffett23/datos";
import { Platform } from "react-native";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const llave = process.env.EXPO_PUBLIC_SUPABASE_LLAVE;
if (!url || !llave) throw new Error("Faltan EXPO_PUBLIC_SUPABASE_URL o EXPO_PUBLIC_SUPABASE_LLAVE");

export const supabase = crearCliente(url, llave, AsyncStorage, Platform.OS === "web");
