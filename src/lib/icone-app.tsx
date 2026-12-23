import { ImageResponse } from "next/og";

// Ícone do app instalado: fundo da marca com "2ª" ao centro.
// O desenho fica dentro do círculo central (80%), para servir também como ícone "maskable".
export function iconeApp(tamanho: number) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0b1b3f",
        }}
      >
        <div
          style={{
            width: "62%",
            height: "62%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: "9999px",
            border: `${Math.max(2, Math.round(tamanho * 0.025))}px solid rgba(255,255,255,0.35)`,
            color: "white",
            fontSize: Math.round(tamanho * 0.3),
            fontWeight: 700,
            letterSpacing: "-0.04em",
          }}
        >
          2ª
        </div>
      </div>
    ),
    { width: tamanho, height: tamanho },
  );
}
