import type { MetadataRoute } from "next";

// Manifesto do app: permite instalar o Radar no celular e no computador.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Radar 2ª Praça",
    short_name: "Radar 2ª",
    description: "Carros em leilão judicial de 2ª praça em São Paulo, com raio-X de edital, processo e custos.",
    lang: "pt-BR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0b1b3f",
    theme_color: "#0b1b3f",
    icons: [
      { src: "/icone-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icone-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icone-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Radar", url: "/?praca=radar" },
      { name: "Coletas", url: "/coletas" },
      { name: "Adicionar lote", url: "/importar" },
    ],
  };
}
