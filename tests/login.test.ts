import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createClient, signInWithPassword } = vi.hoisted(() => ({
  createClient: vi.fn(),
  signInWithPassword: vi.fn(),
}));

const { getDatabase, upsertUsuarioDesdeAuth } = vi.hoisted(() => ({
  getDatabase: vi.fn(() => ({ name: "db" })),
  upsertUsuarioDesdeAuth: vi.fn(),
}));

const { redirect } = vi.hoisted(() => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient }));
vi.mock("@/server/db", () => ({ getDatabase }));
vi.mock("@/server/session", () => ({ upsertUsuarioDesdeAuth }));
vi.mock("next/navigation", () => ({ redirect }));

import { loginAction } from "@/app/login/actions";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const USER = {
  id: USER_ID,
  email: "ana@example.com",
  user_metadata: { nombre: "Ana" },
};
const SAVED_USER = {
  id: USER_ID,
  nombre: "Ana",
  email: "ana@example.com",
};

function formulario(
  email: string,
  password: string,
  next?: string
): FormData {
  const formData = new FormData();
  formData.set("email", email);
  formData.set("password", password);
  if (next !== undefined) {
    formData.set("next", next);
  }
  return formData;
}

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.clearAllMocks();
  createClient.mockResolvedValue({ auth: { signInWithPassword } });
  signInWithPassword.mockResolvedValue({ data: { user: USER }, error: null });
  upsertUsuarioDesdeAuth.mockResolvedValue(SAVED_USER);
  getDatabase.mockReturnValue({ name: "db" });
  redirect.mockImplementation(() => {
    throw new Error("NEXT_REDIRECT");
  });
  consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  consoleError.mockRestore();
});

describe("loginAction", () => {
  it("valida el formulario sin llamar a Supabase", async () => {
    const result = await loginAction({}, formulario("no-es-correo", "corta"));

    expect(result.fieldErrors).toBeDefined();
    expect(createClient).not.toHaveBeenCalled();
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it("mapea credenciales inválidas sin filtrar el correo ni la contraseña", async () => {
    signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: {
        code: "invalid_credentials",
        status: 400,
        message: "Invalid login credentials",
      },
    });

    const result = await loginAction(
      {},
      formulario("ana@example.com", "secreto123")
    );

    expect(result).toEqual({ error: "Correo o contraseña incorrectos." });
    expect(upsertUsuarioDesdeAuth).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
    expect(consoleError).toHaveBeenCalledWith(
      "No se pudo iniciar sesión con Supabase.",
      {
        code: "invalid_credentials",
        status: 400,
        message: "Invalid login credentials",
      }
    );

    const registrado = JSON.stringify(consoleError.mock.calls);
    expect(registrado).not.toContain("ana@example.com");
    expect(registrado).not.toContain("secreto123");
  });

  it("distingue el correo sin confirmar", async () => {
    signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: {
        code: "email_not_confirmed",
        status: 400,
        message: "Email not confirmed",
      },
    });

    const result = await loginAction(
      {},
      formulario("ana@example.com", "secreto123")
    );

    expect(result).toEqual({
      error:
        "Tu correo aún no está confirmado. Revisa tu bandeja de entrada.",
    });
    expect(upsertUsuarioDesdeAuth).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("distingue el límite de intentos", async () => {
    signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: {
        code: "over_request_rate_limit",
        status: 429,
        message: "Too many requests",
      },
    });

    const result = await loginAction(
      {},
      formulario("ana@example.com", "secreto123")
    );

    expect(result).toEqual({
      error:
        "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.",
    });
    expect(upsertUsuarioDesdeAuth).not.toHaveBeenCalled();
  });

  it("registra al usuario y redirige a next tras un login exitoso", async () => {
    await expect(
      loginAction(
        {},
        formulario("ana@example.com", "secreto123", "/panel/agenda")
      )
    ).rejects.toThrow("NEXT_REDIRECT");

    expect(upsertUsuarioDesdeAuth).toHaveBeenCalledWith(USER, {
      name: "db",
    });
    expect(redirect).toHaveBeenCalledWith("/panel/agenda");
    expect(consoleError).not.toHaveBeenCalled();
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/login",
    "/login?next=/panel",
    "/login/otra",
  ])("no redirige a %s después del login", async (next) => {
    await expect(
      loginAction(
        {},
        formulario("ana@example.com", "secreto123", next)
      )
    ).rejects.toThrow("NEXT_REDIRECT");

    expect(redirect).toHaveBeenCalledWith("/panel");
  });

  it("no redirige si el upsert posterior al login falla", async () => {
    upsertUsuarioDesdeAuth.mockRejectedValue(
      new Error(
        "connect ECONNREFUSED postgresql://usuario:clave@host:5432/db"
      )
    );

    const result = await loginAction(
      {},
      formulario("ana@example.com", "secreto123")
    );

    expect(result).toEqual({
      error: "No pudimos completar el acceso. Intenta de nuevo.",
    });
    expect(redirect).not.toHaveBeenCalled();
    expect(consoleError).toHaveBeenCalledWith(
      "No se pudo registrar el usuario después de iniciar sesión.",
      { message: "connect ECONNREFUSED postgresql://***" }
    );

    const registrado = JSON.stringify(consoleError.mock.calls);
    expect(registrado).not.toContain("usuario:clave");
  });

  it("no redirige si Supabase no devuelve usuario", async () => {
    signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: null,
    });

    const result = await loginAction(
      {},
      formulario("ana@example.com", "secreto123")
    );

    expect(result).toEqual({
      error: "No pudimos completar el acceso. Intenta de nuevo.",
    });
    expect(upsertUsuarioDesdeAuth).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("no redirige si el usuario no tiene correo", async () => {
    signInWithPassword.mockResolvedValue({
      data: { user: { id: USER_ID } },
      error: null,
    });
    upsertUsuarioDesdeAuth.mockResolvedValue(null);

    const result = await loginAction(
      {},
      formulario("ana@example.com", "secreto123")
    );

    expect(result).toEqual({
      error: "No pudimos completar el acceso. Intenta de nuevo.",
    });
    expect(redirect).not.toHaveBeenCalled();
  });
});
