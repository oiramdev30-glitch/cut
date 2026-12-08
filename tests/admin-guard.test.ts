import { beforeEach, describe, expect, it, vi } from "vitest";

const { notFound, connection, getSessionUser, getAdminContext } = vi.hoisted(
  () => ({
    notFound: vi.fn(),
    connection: vi.fn(async () => undefined),
    getSessionUser: vi.fn(),
    getAdminContext: vi.fn(),
  })
);

vi.mock("next/navigation", () => ({ notFound }));
vi.mock("next/server", () => ({ connection }));
vi.mock("@/server/session", () => ({ getSessionUser }));
vi.mock("@/server/db", () => ({ getDatabase: () => ({}) }));
vi.mock("@/server/admin", () => ({ getAdminContext }));

import { requireAdmin } from "@/app/admin/_lib/require-admin";

const USUARIO = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
  nombre: "Admin",
  email: "admin@example.com",
};

beforeEach(() => {
  notFound.mockReset();
  notFound.mockImplementation(() => {
    throw new Error("NEXT_NOT_FOUND");
  });
  connection.mockClear();
  getSessionUser.mockReset();
  getAdminContext.mockReset();
});

describe("guard de /admin", () => {
  it("devuelve 404 sin sesión", async () => {
    getSessionUser.mockResolvedValue(null);

    await expect(requireAdmin()).rejects.toThrow("NEXT_NOT_FOUND");

    expect(notFound).toHaveBeenCalledTimes(1);
    expect(getAdminContext).not.toHaveBeenCalled();
  });

  it("devuelve 404 si la sesión no es de un admin de plataforma", async () => {
    getSessionUser.mockResolvedValue(USUARIO);
    getAdminContext.mockResolvedValue(null);

    await expect(requireAdmin()).rejects.toThrow("NEXT_NOT_FOUND");

    expect(notFound).toHaveBeenCalledTimes(1);
  });

  it("permite entrar al admin de plataforma", async () => {
    getSessionUser.mockResolvedValue(USUARIO);
    getAdminContext.mockResolvedValue({ usuario: USUARIO });

    await expect(requireAdmin()).resolves.toMatchObject({ usuario: USUARIO });

    expect(notFound).not.toHaveBeenCalled();
  });
});
