import { describe, expect, it } from "vitest";
import { buscarPublico, ipInterno } from "./rede";

describe("links colados pela pessoa", () => {
  it("separa rede interna de internet", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "192.168.0.10", "169.254.169.254", "::1", "fd00::1", "::ffff:127.0.0.1", "x"]) expect(ipInterno(ip), ip).toBe(true);
    for (const ip of ["8.8.8.8", "200.147.3.157", "2606:4700::1111"]) expect(ipInterno(ip), ip).toBe(false);
  });
  it("não abre endereço interno nem outro protocolo", async () => {
    for (const u of ["http://127.0.0.1/", "http://localhost/", "http://169.254.169.254/latest", "file:///etc/passwd", "http://8.8.8.8:5432/"])
      await expect(buscarPublico(u, {}), u).rejects.toThrow("endereço não aceito");
  });
});
