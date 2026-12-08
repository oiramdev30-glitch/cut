import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  redirect,
  connection,
  getSessionUser,
  getSessionContext,
  getPanelBarberia,
  esAdminPlataforma,
} = vi.hoisted(() => ({
  redirect: vi.fn(),
  connection: vi.fn(async () => undefined),
  getSessionUser: vi.fn(),
  getSessionContext: vi.fn(),
  getPanelBarberia: vi.fn(),
  esAdminPlataforma: vi.fn(),
}));

vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next/server", () => ({ connection }));
vi.mock("@/server/db", () => ({ getDatabase: () => ({}) }));
vi.mock("@/server/panel", () => ({ getPanelBarberia }));
vi.mock("@/server/admin", () => ({ esAdminPlataforma }));
vi.mock("@/server/session", () => ({ getSessionUser, getSessionContext }));

import { requirePanel } from "@/app/panel/_lib/require-panel";

const USUARIO = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
  nombre: "Usuario",
  email: "usuario@example.com",
};

beforeEach(() => {
  redirect.mockReset();
  redirect.mockImplementation(() => {
    throw new Error("NEXT_REDIRECT");
  });
  connection.mockClear();
  getSessionUser.mockReset();
  getSessionContext.mockReset();
  getPanelBarberia.mockReset();
  esAdminPlataforma.mockReset();
});

describe("guard del panel", () => {
  it("manda a iniciar sesión sin sesión", async () => {
    getSessionUser.mockResolvedValue(null);

    await expect(requirePanel()).rejects.toThrow("NEXT_REDIRECT");

    expect(redirect).toHaveBeenCalledWith("/login?next=/panel");
  });

  it("manda a la pantalla neutral si no tiene barbería", async () => {
    getSessionUser.mockResolvedValue(USUARIO);
    getSessionContext.mockResolvedValue(null);
    esAdminPlataforma.mockResolvedValue(false);

    await expect(requirePanel()).rejects.toThrow("NEXT_REDIRECT");

    expect(redirect).toHaveBeenCalledWith("/panel");
  });

  it("manda a /admin si es administrador de plataforma", async () => {
    getSessionUser.mockResolvedValue(USUARIO);
    getSessionContext.mockResolvedValue(null);
    esAdminPlataforma.mockResolvedValue(true);

    await expect(requirePanel()).rejects.toThrow("NEXT_REDIRECT");

    expect(redirect).toHaveBeenCalledWith("/admin");
  });
});
