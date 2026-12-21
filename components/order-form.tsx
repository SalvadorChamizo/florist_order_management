"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react";
import { saveOrder } from "@/app/(app)/pedidos/actions";
import { formatMoney, parseMoney, sumLines } from "@/lib/format";
import { FULFILMENT_LABELS, SIZE_LABELS, TIME_SLOT_LABELS } from "@/lib/orders/labels";
import type { FieldErrors, OrderFormValues } from "@/lib/orders/schema";
import { FULFILMENT_TYPES, SIZES, TIME_SLOTS, type Order, type Product } from "@/lib/orders/types";

const FLORISTS_LIST_ID = "florists";

type LineValues = OrderFormValues["lines"][number];
type KeyedLine = LineValues & { key: number };
type Failure = { message: string; existingOrderId?: string };

const toPriceText = (price: string | null) => price?.replace(".", ",") ?? "";

function emptyLine(products: Product[]): LineValues {
  return {
    productId: products[0]?.id ?? "",
    quantity: "1",
    description: "",
    size: "",
    nichePosition: "",
    requestedFlorist: "",
    containerSource: "SHOP",
    containerReceived: false,
    unitPrice: toPriceText(products[0]?.basePrice ?? null),
  };
}

function initialValues(order: Order | undefined, products: Product[]): OrderFormValues {
  return {
    customerName: order?.customerName ?? "",
    customerPhone: order?.customerPhone ?? "",
    customerEmail: order?.customerEmail ?? "",
    fulfilmentType: order?.fulfilmentType ?? "PICKUP",
    dueDate: order?.dueDate ?? "",
    timeSlot: order?.timeSlot ?? "",
    deliveryAddress: order?.deliveryAddress ?? "",
    recipientName: order?.recipientName ?? "",
    recipientPhone: order?.recipientPhone ?? "",
    totalPrice: toPriceText(order?.totalPrice ?? null),
    notes: order?.notes ?? "",
    lines: order?.lines.map((line) => ({
      productId: line.productId,
      quantity: String(line.quantity),
      description: line.description ?? "",
      size: line.size ?? "",
      nichePosition: line.nichePosition ?? "",
      requestedFlorist: line.requestedFlorist ?? "",
      containerSource: line.containerSource,
      containerReceived: line.containerReceived,
      unitPrice: toPriceText(line.unitPrice),
    })) ?? [emptyLine(products)],
  };
}

type Props = { products: Product[]; florists: string[]; order?: Order; minDate: string };

export function OrderForm({ products, florists, order, minDate }: Props) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const idempotencyKey = useRef<string>(undefined);
  const [{ lines: firstLines, ...firstFields }] = useState(() => initialValues(order, products));
  const [fields, setFields] = useState(firstFields);
  const [lines, setLines] = useState<KeyedLine[]>(() => firstLines.map((line, key) => ({ ...line, key })));
  const nextKey = useRef(firstLines.length);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<Failure | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, startTransition] = useTransition();

  // Warns before closing or reloading the tab with unsaved work.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    if (Object.keys(errors).length > 0) {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }
  }, [errors]);

  function setField<K extends keyof typeof fields>(name: K, value: (typeof fields)[K]) {
    setDirty(true);
    setFields((current) => ({ ...current, [name]: value }));
  }

  function setLine(key: number, change: Partial<LineValues>) {
    setDirty(true);
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...change } : line)));
  }

  function addLine(values: LineValues, afterIndex = lines.length - 1) {
    setDirty(true);
    setErrors({});
    setFailure(null);
    const added = { ...values, key: nextKey.current++ };
    setLines((current) => current.toSpliced(afterIndex + 1, 0, added));
  }

  function removeLine(key: number) {
    setDirty(true);
    setErrors({});
    setFailure(null);
    setLines((current) => current.filter((line) => line.key !== key));
  }

  function submit() {
    setFailure(null);
    // The same key is sent on every retry, so a lost reply cannot create a second order.
    const target = order
      ? { orderId: order.id, version: order.version }
      : { idempotencyKey: (idempotencyKey.current ??= crypto.randomUUID()) };
    const values: OrderFormValues = {
      ...fields,
      lines: lines.map((line) => ({
        productId: line.productId,
        quantity: line.quantity,
        description: line.description,
        size: line.size,
        nichePosition: line.nichePosition,
        requestedFlorist: line.requestedFlorist,
        containerSource: line.containerSource,
        containerReceived: line.containerReceived,
        unitPrice: line.unitPrice,
      })),
    };
    startTransition(async () => {
      try {
        const result = await saveOrder(target, values);
        if (result.ok) {
          setDirty(false);
          router.push(`/pedidos/${result.id}`);
          return;
        }
        setErrors(result.fieldErrors ?? {});
        setFailure({ message: result.message, existingOrderId: result.existingOrderId });
      } catch {
        setFailure({
          message: "No se ha podido guardar. No cierres esta página: comprueba la conexión y pulsa Guardar otra vez.",
        });
      }
    });
  }

  const sum = sumLines(
    lines.map((line) => ({
      quantity: /^\d+$/.test(line.quantity) ? Number(line.quantity) : 0,
      unitPrice: parseMoney(line.unitPrice),
    })),
  );
  const isDelivery = fields.fulfilmentType === "DELIVERY";

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="mt-4 space-y-6"
    >
      <Section title="Cliente">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombre" error={errors.customerName}>
            {(props) => (
              <input
                {...props}
                autoComplete="off"
                value={fields.customerName}
                onChange={(event) => setField("customerName", event.target.value)}
              />
            )}
          </Field>
          <Field label="Teléfono" error={errors.customerPhone}>
            {(props) => (
              <input
                {...props}
                type="tel"
                autoComplete="off"
                value={fields.customerPhone}
                onChange={(event) => setField("customerPhone", event.target.value)}
              />
            )}
          </Field>
          <Field label="Correo" optional error={errors.customerEmail}>
            {(props) => (
              <input
                {...props}
                type="email"
                autoComplete="off"
                value={fields.customerEmail}
                onChange={(event) => setField("customerEmail", event.target.value.trim())}
              />
            )}
          </Field>
        </div>
      </Section>

      <Section title="Fecha y entrega">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Para el día" error={errors.dueDate}>
            {(props) => (
              <input
                {...props}
                type="date"
                min={minDate}
                value={fields.dueDate}
                onChange={(event) => setField("dueDate", event.target.value)}
              />
            )}
          </Field>
          <Field label="Hora del día" error={errors.timeSlot}>
            {(props) => (
              <select
                {...props}
                value={fields.timeSlot}
                onChange={(event) => setField("timeSlot", event.target.value as typeof fields.timeSlot)}
              >
                <option value="">Cualquiera</option>
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {TIME_SLOT_LABELS[slot]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Entrega" error={errors.fulfilmentType}>
            {(props) => (
              <select
                {...props}
                value={fields.fulfilmentType}
                onChange={(event) => setField("fulfilmentType", event.target.value as typeof fields.fulfilmentType)}
              >
                {FULFILMENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {FULFILMENT_LABELS[type]}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        {isDelivery && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Dirección de entrega" error={errors.deliveryAddress}>
                {(props) => (
                  <textarea
                    {...props}
                    rows={2}
                    value={fields.deliveryAddress}
                    onChange={(event) => setField("deliveryAddress", event.target.value)}
                  />
                )}
              </Field>
            </div>
            <Field label="Quién lo recibe" optional error={errors.recipientName}>
              {(props) => (
                <input
                  {...props}
                  autoComplete="off"
                  value={fields.recipientName}
                  onChange={(event) => setField("recipientName", event.target.value)}
                />
              )}
            </Field>
            <Field label="Teléfono de quien lo recibe" optional error={errors.recipientPhone}>
              {(props) => (
                <input
                  {...props}
                  type="tel"
                  autoComplete="off"
                  value={fields.recipientPhone}
                  onChange={(event) => setField("recipientPhone", event.target.value)}
                />
              )}
            </Field>
          </div>
        )}
      </Section>

      <Section title="Qué lleva">
        <datalist id={FLORISTS_LIST_ID}>
          {florists.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <ol className="divide-y divide-rule">
          {lines.map((line, index) => (
            <li key={line.key} className="py-5 first:pt-0" aria-label={`Línea ${index + 1}`}>
              <LineFields
                line={line}
                products={products}
                errors={errors}
                prefix={`lines.${index}`}
                onChange={(change) => setLine(line.key, change)}
              />
              <div className="mt-3 flex flex-wrap gap-x-5">
                <button
                  type="button"
                  className="min-h-11 text-brand underline underline-offset-4"
                  onClick={() => addLine(line, index)}
                >
                  Añadir otra igual
                </button>
                {lines.length > 1 && (
                  <button
                    type="button"
                    className="min-h-11 text-alert underline underline-offset-4"
                    onClick={() => removeLine(line.key)}
                  >
                    Quitar
                  </button>
                )}
              </div>
            </li>
          ))}
        </ol>
        {errors.lines && <p className="mb-3 font-semibold text-alert">{errors.lines}</p>}
        <button type="button" className="btn btn-secondary w-full sm:w-auto" onClick={() => addLine(emptyLine(products))}>
          Añadir línea
        </button>
      </Section>

      <Section title="Precio y notas">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Field label="Precio total (€)" optional error={errors.totalPrice}>
              {(props) => (
                <input
                  {...props}
                  inputMode="decimal"
                  autoComplete="off"
                  value={fields.totalPrice}
                  onChange={(event) => setField("totalPrice", event.target.value)}
                />
              )}
            </Field>
            {sum !== null && sum !== parseMoney(fields.totalPrice) && (
              <p className="mt-1 text-soft">
                Las líneas suman {formatMoney(sum)}.{" "}
                <button
                  type="button"
                  className="min-h-11 text-brand underline underline-offset-4"
                  onClick={() => setField("totalPrice", toPriceText(sum))}
                >
                  Usar esta suma
                </button>
              </p>
            )}
          </div>
          <Field label="Notas" optional error={errors.notes}>
            {(props) => (
              <textarea
                {...props}
                rows={3}
                value={fields.notes}
                onChange={(event) => setField("notes", event.target.value)}
              />
            )}
          </Field>
        </div>
      </Section>

      <div className="sticky bottom-0 -mx-4 border-t border-rule bg-paper px-4 py-3">
        <div role="alert" className="mb-2 font-semibold text-alert empty:hidden">
          {failure?.message}
          {failure?.existingOrderId && (
            <Link href={`/pedidos/${failure.existingOrderId}`} className="ml-2 underline underline-offset-4">
              Abrir el pedido
            </Link>
          )}
        </div>
        <div className="flex gap-3">
          <button className="btn btn-primary flex-1 sm:flex-none" disabled={pending}>
            {pending ? "Guardando…" : "Guardar pedido"}
          </button>
          <Link href={order ? `/pedidos/${order.id}` : "/pedidos"} className="btn btn-secondary">
            Cancelar
          </Link>
        </div>
      </div>
    </form>
  );
}

type LineFieldsProps = {
  line: LineValues;
  products: Product[];
  errors: FieldErrors;
  prefix: string;
  onChange: (change: Partial<LineValues>) => void;
};

function LineFields({ line, products, errors, prefix, onChange }: LineFieldsProps) {
  function changeProduct(productId: string) {
    const priceOf = (id: string) => toPriceText(products.find((product) => product.id === id)?.basePrice ?? null);
    // Replaces the price only when nobody has typed a different one.
    const keepsPrice = line.unitPrice !== priceOf(line.productId);
    onChange(keepsPrice ? { productId } : { productId, unitPrice: priceOf(productId) });
  }

  return (
    <div className="grid grid-cols-[5.5rem_1fr] gap-3 sm:grid-cols-[5.5rem_1fr_1fr_1fr]">
      <Field label="Cantidad" error={errors[`${prefix}.quantity`]}>
        {(props) => (
          <input
            {...props}
            inputMode="numeric"
            autoComplete="off"
            value={line.quantity}
            onChange={(event) => onChange({ quantity: event.target.value })}
          />
        )}
      </Field>
      <Field label="Producto" error={errors[`${prefix}.productId`]}>
        {(props) => (
          <select {...props} value={line.productId} onChange={(event) => changeProduct(event.target.value)}>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <div className="col-span-2 grid grid-cols-2 gap-3">
        <Field label="Tamaño" error={errors[`${prefix}.size`]}>
          {(props) => (
            <select
              {...props}
              value={line.size}
              onChange={(event) => onChange({ size: event.target.value as LineValues["size"] })}
            >
              <option value="">Sin indicar</option>
              {SIZES.map((size) => (
                <option key={size} value={size}>
                  {SIZE_LABELS[size]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Nicho" error={errors[`${prefix}.nichePosition`]}>
          {(props) => (
            <input
              {...props}
              autoComplete="off"
              placeholder="1º, 3º, bajo…"
              value={line.nichePosition}
              onChange={(event) => onChange({ nichePosition: event.target.value })}
            />
          )}
        </Field>
      </div>
      <div className="col-span-2 sm:col-span-3">
        <Field label="Flores y colores" error={errors[`${prefix}.description`]}>
          {(props) => (
            <textarea
              {...props}
              rows={2}
              value={line.description}
              onChange={(event) => onChange({ description: event.target.value })}
            />
          )}
        </Field>
      </div>
      <div className="col-span-2 sm:col-span-1">
        <Field label="Precio unidad (€)" optional error={errors[`${prefix}.unitPrice`]}>
          {(props) => (
            <input
              {...props}
              inputMode="decimal"
              autoComplete="off"
              value={line.unitPrice}
              onChange={(event) => onChange({ unitPrice: event.target.value })}
            />
          )}
        </Field>
      </div>
      <div className="col-span-2">
        <Field label="Quién lo hace" optional error={errors[`${prefix}.requestedFlorist`]}>
          {(props) => (
            <input
              {...props}
              list={FLORISTS_LIST_ID}
              autoComplete="off"
              placeholder="Si el cliente pide a alguien"
              value={line.requestedFlorist}
              onChange={(event) => onChange({ requestedFlorist: event.target.value })}
            />
          )}
        </Field>
      </div>
      <div className="col-span-full flex flex-wrap gap-x-6">
        <Checkbox
          label="El cliente trae la jardinera"
          checked={line.containerSource === "CUSTOMER"}
          onChange={(checked) =>
            onChange({ containerSource: checked ? "CUSTOMER" : "SHOP", containerReceived: false })
          }
        />
        {line.containerSource === "CUSTOMER" && (
          <Checkbox
            label="Ya la ha traído"
            checked={line.containerReceived}
            onChange={(containerReceived) => onChange({ containerReceived })}
          />
        )}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-md border border-rule bg-sheet">
      <h2 className="rounded-t-md bg-band px-4 py-2 font-bold">{title}</h2>
      <div className="p-4">{children}</div>
    </section>
  );
}

type ControlProps = { id: string; className: string; "aria-invalid": boolean; "aria-describedby"?: string };
type FieldProps = {
  label: string;
  optional?: boolean;
  error?: string;
  children: (props: ControlProps) => ReactNode;
};

function Field({ label, optional, error, children }: FieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-semibold">
        {label}
        {optional && <span className="font-normal text-soft"> (opcional)</span>}
      </label>
      {children({
        id,
        className: "field",
        "aria-invalid": Boolean(error),
        "aria-describedby": error ? errorId : undefined,
      })}
      {error && (
        <p id={errorId} className="mt-1 font-semibold text-alert">
          {error}
        </p>
      )}
    </div>
  );
}

type CheckboxProps = { label: string; checked: boolean; onChange: (checked: boolean) => void };

function Checkbox({ label, checked, onChange }: CheckboxProps) {
  return (
    <label className="flex min-h-12 items-center gap-3">
      <input
        type="checkbox"
        className="size-6 accent-brand"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
}
