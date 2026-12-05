import "server-only";
import { env } from "./env";

export function serviceFee(): number {
  return env.serviceFeeLkr;
}
