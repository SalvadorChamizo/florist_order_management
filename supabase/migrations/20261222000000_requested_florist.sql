-- The person the customer asks to make an arrangement, if any.
alter table public.order_lines add column requested_florist text;
