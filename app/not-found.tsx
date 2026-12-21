import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-bold">No encontramos esta página</h1>
      <p className="mt-2">Puede que el enlace esté incompleto.</p>
      <Link href="/pedidos" className="btn btn-primary mt-6">
        Ver pedidos
      </Link>
    </main>
  );
}
