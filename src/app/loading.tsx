/** Desenho da página enquanto os carros chegam: mesmo formato, para nada pular. */
export default function Carregando() {
  return (
    <div role="status" aria-label="Carregando" className="animate-pulse space-y-4">
      <div className="h-9 w-64 rounded bg-slate-300" />
      <div className="h-32 rounded-lg bg-white" />
      <div className="h-12 rounded-md bg-white" />
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-72 rounded-lg bg-white sm:h-[26rem]" />
        ))}
      </div>
    </div>
  );
}
