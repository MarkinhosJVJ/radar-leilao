/** A marca do Radar: uma placa Mercosul. */
export function Placa({ grande }: { grande?: boolean }) {
  return (
    <span className={`inline-flex flex-col overflow-hidden border-asfalto bg-white text-asfalto ${grande ? "rounded-xl border-4" : "rounded-md border-2"}`}>
      <span className={`bg-marca text-center font-semibold leading-none text-white ${grande ? "px-3 py-1.5 text-sm" : "px-1.5 py-[3px] text-[9px]"}`}>Radar</span>
      <span className={`font-titulo font-bold leading-none tracking-wide ${grande ? "px-5 pb-3 pt-2.5 text-5xl" : "px-2 pb-1 pt-[3px] text-lg"}`}>2ª praça</span>
    </span>
  );
}
