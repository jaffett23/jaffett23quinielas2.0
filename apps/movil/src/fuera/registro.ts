/** En la web no hay Live Activities, widgets ni notificación fija. Las versiones nativas: registro.ios.ts y registro.android.ts. */
import type { PropsWidgets } from "@jaffett23/reglas";

export function arrancarFuera(): () => void {
  return () => {};
}

export function escribirWidgets(_props: PropsWidgets): void {}
