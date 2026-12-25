import { ImageResponse } from "next/og";

// Ícone do app instalado: uma placa de carro com "2ª" sobre o azul da marca.
// O desenho fica dentro do círculo central (80%), para servir também como ícone "maskable".
export function iconeApp(tamanho: number) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#1a3e9c" }}>
        <div
          style={{
            width: "72%",
            height: "46%",
            display: "flex",
            flexDirection: "column",
            borderRadius: Math.round(tamanho * 0.06),
            border: `${Math.max(2, Math.round(tamanho * 0.025))}px solid #1b2330`,
            background: "#ffffff",
            overflow: "hidden",
          }}
        >
          <div style={{ height: "22%", background: "#f7c325" }} />
          <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: "#1b2330", fontSize: Math.round(tamanho * 0.3), fontWeight: 700 }}>2ª</div>
        </div>
      </div>
    ),
    { width: tamanho, height: tamanho },
  );
}
