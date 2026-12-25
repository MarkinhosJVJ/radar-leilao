import type { Metadata } from "next";
import { Placa } from "@/components/Placa";
import { FormEntrar } from "./FormEntrar";

export const metadata: Metadata = { title: "Entrar" };

export default function Entrar() {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-sm flex-col items-center justify-center gap-8 py-8 text-center">
      <Placa grande />
      <FormEntrar />
    </div>
  );
}
