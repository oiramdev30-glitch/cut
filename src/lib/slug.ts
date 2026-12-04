import { z } from "zod";

export const SLUG_MIN_LENGTH = 3;
export const SLUG_MAX_LENGTH = 40;

export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  "admin",
  "api",
  "app",
  "assets",
  "auth",
  "agenda",
  "barberias",
  "barberos",
  "cancelar",
  "demo",
  "demo-admin",
  "favicon",
  "horarios",
  "images",
  "login",
  "logout",
  "nueva",
  "panel",
  "public",
  "registro",
  "robots",
  "salir",
  "servicios",
  "sitemap",
  "static",
  "www",
  "_next",
]);

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug);
}

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(
    SLUG_MIN_LENGTH,
    `El enlace debe tener al menos ${SLUG_MIN_LENGTH} caracteres.`
  )
  .max(
    SLUG_MAX_LENGTH,
    `El enlace debe tener como máximo ${SLUG_MAX_LENGTH} caracteres.`
  )
  .regex(
    /^[a-z0-9-]+$/,
    "El enlace solo puede tener minúsculas, números y guiones."
  )
  .refine(
    (value) => !value.startsWith("-") && !value.endsWith("-"),
    "El enlace no puede empezar ni terminar con guion."
  );
