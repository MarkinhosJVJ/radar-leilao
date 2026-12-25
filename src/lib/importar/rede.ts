import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

/** Endereços que não são da internet pública (rede interna, a própria máquina, metadados de nuvem). */
const INTERNOS = new BlockList();
for (const [ip, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3]] as const)
  INTERNOS.addSubnet(ip, bits, "ipv4");
for (const [ip, bits] of [["::", 127], ["64:ff9b::", 96], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8]] as const)
  INTERNOS.addSubnet(ip, bits, "ipv6");

export function ipInterno(ip: string): boolean {
  const v = isIP(ip);
  return v === 0 || INTERNOS.check(ip, v === 6 ? "ipv6" : "ipv4");
}

async function conferir(url: URL) {
  if (!/^https?:$/.test(url.protocol) || url.username || (url.port && !["80", "443"].includes(url.port))) throw new Error("endereço não aceito");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const ips = isIP(host) ? [host] : (await lookup(host, { all: true })).map((r) => r.address);
  if (!ips.length || ips.some(ipInterno)) throw new Error("endereço não aceito");
}

/** Abre um link colado pela pessoa, sem deixar que ele leve à rede interna (nem por redirecionamento). */
export async function buscarPublico(endereco: string, init: RequestInit): Promise<Response> {
  let url = new URL(endereco);
  for (let i = 0; i < 6; i++) {
    await conferir(url);
    const res = await fetch(url, { ...init, redirect: "manual" });
    const para = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
    if (!para) return res;
    url = new URL(para, url);
  }
  throw new Error("redirecionamentos demais");
}
