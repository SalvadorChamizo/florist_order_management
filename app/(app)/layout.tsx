import Link from "next/link";
import { logout } from "@/app/login/actions";
import { requireUser } from "@/lib/auth";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  return (
    <>
      <header className="bg-brand text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-2">
          <Link href="/pedidos" className="py-2 text-xl font-bold focus-visible:outline-white">
            Pedidos
          </Link>
          <form action={logout} className="flex items-center gap-3">
            <span className="max-w-32 truncate sm:max-w-none">{user.displayName}</span>
            <button className="min-h-11 px-2 underline underline-offset-4 focus-visible:outline-white">Salir</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-5">{children}</main>
    </>
  );
}
