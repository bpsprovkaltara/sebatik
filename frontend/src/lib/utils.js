import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/* Penggabung className standar shadcn: clsx menyeleksi nilai kondisional,
   tailwind-merge menanggulangi konflik utility bertabrakan. */
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
