"use client";

export default function ErrorPage() {
  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-bold">No se ha podido cargar la página</h1>
      <p className="mt-2">Comprueba la conexión a internet y vuelve a intentarlo.</p>
      <button type="button" className="btn btn-primary mt-6" onClick={() => window.location.reload()}>
        Volver a intentarlo
      </button>
    </main>
  );
}
