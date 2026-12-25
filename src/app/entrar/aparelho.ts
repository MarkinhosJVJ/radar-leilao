/** Nome fácil de reconhecer na lista de aparelhos: "iPhone, Safari". */
export function nomeDoAparelho(ua = navigator.userAgent): string {
  const onde = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac/.test(ua) ? "Mac" : "Aparelho";
  const nav = /Edg/.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung" : /Chrome|CriOS/.test(ua) ? "Chrome" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /Safari/.test(ua) ? "Safari" : null;
  return nav ? `${onde}, ${nav}` : onde;
}

export function explicarErro(e: unknown): string {
  const nome = (e as Error)?.name;
  if (nome === "NotAllowedError" || nome === "AbortError") return "O aparelho não confirmou. Toque de novo e olhe para a câmera, ou use a digital ou o PIN.";
  if (nome === "InvalidStateError") return "Este aparelho já está cadastrado. Volte para a tela de entrar.";
  if (nome === "Error" || nome === "WebAuthnError") return (e as Error).message;
  return "Não deu certo. Confira a internet e tente de novo.";
}
