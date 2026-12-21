"use client";

import { useState, useTransition } from "react";
import { setOrderStatus } from "@/app/(app)/pedidos/actions";
import { nextStatus, previousStatus } from "@/lib/orders/status";
import type { FulfilmentType, OrderStatus } from "@/lib/orders/types";

const NEXT_LABELS: Partial<Record<OrderStatus, string>> = {
  IN_PROGRESS: "Empezar a preparar",
  READY: "Marcar como listo",
  COLLECTED: "Marcar como recogido",
  DELIVERED: "Marcar como entregado",
};

const CONFIRMATIONS: Partial<Record<OrderStatus, { question: string; confirm: string }>> = {
  COLLECTED: { question: "¿El cliente ya ha recogido el pedido? Después no se puede cambiar.", confirm: "Sí, recogido" },
  DELIVERED: { question: "¿El pedido ya está entregado? Después no se puede cambiar.", confirm: "Sí, entregado" },
  CANCELED: { question: "¿Anular este pedido? Después no se puede recuperar.", confirm: "Sí, anular" },
};

type Props = { id: string; status: OrderStatus; fulfilment: FulfilmentType };

export function StatusActions({ id, status, fulfilment }: Props) {
  const [confirming, setConfirming] = useState<OrderStatus | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const next = nextStatus(status, fulfilment);
  const previous = previousStatus(status);
  const confirmation = confirming && CONFIRMATIONS[confirming];

  function change(to: OrderStatus) {
    setError("");
    startTransition(async () => {
      try {
        const result = await setOrderStatus(id, status, to);
        if (result.error) setError(result.error);
        setConfirming(null);
      } catch {
        setError("No se ha podido guardar. Comprueba la conexión y vuelve a intentarlo.");
      }
    });
  }

  return (
    <div>
      {confirmation ? (
        <div role="group" aria-label="Confirmar" className="rounded-md border border-rule bg-sheet p-4">
          <p className="font-semibold">{confirmation.question}</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button
              type="button"
              autoFocus
              disabled={pending}
              onClick={() => change(confirming)}
              className={`btn ${confirming === "CANCELED" ? "btn-danger" : "btn-primary"}`}
            >
              {confirmation.confirm}
            </button>
            <button type="button" disabled={pending} onClick={() => setConfirming(null)} className="btn btn-secondary">
              No, volver
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {next && (
            <button
              type="button"
              disabled={pending}
              onClick={() => (CONFIRMATIONS[next] ? setConfirming(next) : change(next))}
              className="btn btn-primary"
            >
              {NEXT_LABELS[next]}
            </button>
          )}
          {previous && (
            <button type="button" disabled={pending} onClick={() => change(previous)} className="btn btn-secondary">
              {previous === "CREATED" ? "Volver a pendiente" : "Volver a preparación"}
            </button>
          )}
          <button type="button" disabled={pending} onClick={() => setConfirming("CANCELED")} className="btn btn-danger">
            Anular pedido
          </button>
        </div>
      )}
      <p role="alert" className="mt-3 font-semibold text-alert empty:hidden">
        {error}
      </p>
    </div>
  );
}
