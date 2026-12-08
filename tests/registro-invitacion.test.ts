import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { invitaciones, usuarios } from "../src/db/schema";
import { hashToken } from "../src/server/tokens";
import {
  BARBERIA_A,
  BARBERO_A1,
  seedServerFixtures,
} from "./helpers/server-fixtures";
import { testClient, testDb as db, truncateAll } from "./helpers/test-db";

const { signUp } = vi.hoisted(() => ({ signUp: vi.fn() }));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({ auth: { signUp } })),
}));

vi.mock("@/server/db", async () => {
  const { testDb } = await import("./helpers/test-db");
  return { getDatabase: () => testDb };
});

import { registrarInvitacionAction } from "@/app/invitacion/[token]/actions";

const TOKEN_VALIDO = "token-de-invitacion-de-prueba-1234567890";
const CREADA_POR = "ffffffff-ffff-4fff-8fff-fffffffffff1";

function formulario(email: string, password: string): FormData {
  const formData = new FormData();
  formData.set("email", email);
  formData.set("password", password);
  return formData;
}

async function crearInvitacionValida(): Promise<void> {
  await db.insert(invitaciones).values({
    barberiaId: BARBERIA_A,
    barberoId: BARBERO_A1,
    rol: "dueno",
    creadaPor: CREADA_POR,
    tokenHash: hashToken(TOKEN_VALIDO),
    expiraAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  });
}

beforeEach(async () => {
  await truncateAll();
  await seedServerFixtures();
  await db
    .insert(usuarios)
    .values({ id: CREADA_POR, email: "admin@example.com", nombre: "Admin" });
  signUp.mockReset();
  signUp.mockResolvedValue({ data: { session: null }, error: null });
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await testClient.end();
});

describe("registro desde invitación", () => {
  it("no llama signUp si el token no es válido", async () => {
    const result = await registrarInvitacionAction(
      TOKEN_VALIDO,
      {},
      formulario("nuevo@example.com", "secreto123")
    );

    expect(result).toEqual({ error: "El acceso es por invitación." });
    expect(signUp).not.toHaveBeenCalled();
  });

  it("no llama signUp con datos inválidos", async () => {
    await db.insert(invitaciones).values({
      barberiaId: BARBERIA_A,
      barberoId: BARBERO_A1,
      rol: "dueno",
      creadaPor: CREADA_POR,
      tokenHash: hashToken(TOKEN_VALIDO),
      expiraAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    });

    const result = await registrarInvitacionAction(
      TOKEN_VALIDO,
      {},
      formulario("no-es-correo", "corta")
    );

    expect(result.fieldErrors).toBeDefined();
    expect(signUp).not.toHaveBeenCalled();
  });

  it("crea la cuenta solo con un token de invitación válido", async () => {
    await crearInvitacionValida();

    const result = await registrarInvitacionAction(
      TOKEN_VALIDO,
      {},
      formulario("nuevo@example.com", "secreto123")
    );

    expect(signUp).toHaveBeenCalledTimes(1);
    expect(signUp).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "nuevo@example.com",
        password: "secreto123",
      })
    );
    expect(result.message).toContain("Revisa tu correo");
  });

  it.each([
    [
      "weak_password",
      422,
      "La contraseña no cumple los requisitos",
    ],
    [
      "over_email_send_rate_limit",
      429,
      "Intenta de nuevo en unos minutos",
    ],
    [
      "user_already_exists",
      422,
      "Si ya tienes cuenta, inicia sesión desde la invitación",
    ],
    [
      "email_exists",
      422,
      "Si ya tienes cuenta, inicia sesión desde la invitación",
    ],
  ])(
    "mapea el error %s a un mensaje útil",
    async (code, status, expected) => {
      await crearInvitacionValida();
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      signUp.mockResolvedValue({
        data: { session: null },
        error: { code, status, message: "Error de Supabase" },
      });

      const result = await registrarInvitacionAction(
        TOKEN_VALIDO,
        {},
        formulario("nuevo@example.com", "secreto123")
      );

      expect(result).toEqual({ error: expected });
    }
  );

  it("registra solo code, status y message, nunca datos sensibles", async () => {
    await crearInvitacionValida();
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    signUp.mockResolvedValue({
      data: { session: null },
      error: {
        code: "weak_password",
        status: 422,
        message: "Password should be longer",
      },
    });

    await registrarInvitacionAction(
      TOKEN_VALIDO,
      {},
      formulario("secreto@example.com", "clave-secreta")
    );

    expect(consoleError).toHaveBeenCalledTimes(1);
    expect(consoleError).toHaveBeenCalledWith(
      "No se pudo crear la cuenta con Supabase.",
      {
        code: "weak_password",
        status: 422,
        message: "Password should be longer",
      }
    );

    const registrado = JSON.stringify(consoleError.mock.calls);
    expect(registrado).not.toContain("secreto@example.com");
    expect(registrado).not.toContain("clave-secreta");
    expect(registrado).not.toContain(TOKEN_VALIDO);
  });
});
