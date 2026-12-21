# Domain Model

## Purpose

This document defines the core domain model of the Floristeria Order Management System.
It describes the main business entities, their responsibilities, relationships, and key rules.

The domain model represents **business concepts**, independent of technical implementation details.

---

## Core Domain Concepts

The system is centered around the management of flower orders placed by customers and handled by employees.

The main domain concepts are:
- Order
- OrderLine
- Payment
- Customer
- Product
- User

---

## Entity: Order

### Description
Represents a customer order for a floral arrangement, including its lifecycle and associated data.

### Attributes
- id: unique identifier
- orderNumber: human-readable order reference
- version: number that increases with every change, used to detect simultaneous edits
- status: current state of the order
- fulfilmentType: PICKUP or DELIVERY
- dueDate: date the order must be ready for pickup or delivery
- timeSlot: optional part of the day (MORNING or AFTERNOON)
- deliveryAddress: address, for delivery orders only
- recipientName, recipientPhone: person receiving a delivery, if not the customer
- totalPrice: agreed price of the order, optional until it is known
- paymentStatus: UNPAID, PARTIALLY_PAID or PAID, calculated from the payments
- notes: optional custom message or instructions
- createdAt: creation timestamp

### Responsibilities
- Maintain its current lifecycle state
- Enforce valid status transitions
- Represent a complete and consistent order
- Calculate the payment status and the amount pending

---

## Entity: OrderLine

### Description
Represents one item of an order. It belongs to a single order and has no meaning outside it.

### Attributes
- id: unique identifier
- quantity: number of units
- description: free text with flowers, colours and finish
- size: optional (SMALL, MEDIUM or LARGE)
- nichePosition: optional free text, such as "1st" or "low"
- requestedFlorist: optional name of the person the customer asks to make it
- containerSource: SHOP or CUSTOMER
- containerReceived: whether a customer's container is already in the shop
- unitPrice: optional price per unit

### Responsibilities
- Describe what has to be prepared
- Provide the quantities for the preparation list

A line that is "the same as the previous one" is stored as a full copy, so that each line can be prepared without reading the others.

---

## Entity: Payment

### Description
Represents an amount received for an order, before or at the time of pickup or delivery.

### Attributes
- id: unique identifier
- amount: amount received
- receivedAt: timestamp

### Responsibilities
- Keep a record of what the customer has already paid

---

## Entity: Customer

### Description
Represents a customer placing one or more orders.

### Attributes
- id: unique identifier
- name: customer name
- phoneNumber: contact phone number
- email: contact email

### Responsibilities
- Store customer contact information
- Be associated with one or more orders

---

## Entity: Product

### Description
Represents a type of floral arrangement or product offered by the floristería.

### Attributes
- id: unique identifier
- name: product name
- basePrice: optional default price
- description: optional description

### Responsibilities
- Define the type of product associated with an order line
- Provide pricing reference information

---

## Entity: User

### Description
Represents an internal system user (employee or administrator).

### Attributes
- id: unique identifier
- email: login identifier
- displayName: name shown in the application
- role: user role (ADMIN or EMPLOYEE)

### Responsibilities
- Authenticate into the system
- Perform authorized operations based on role

---

## Order Lifecycle

Orders follow a predefined lifecycle represented by the `OrderStatus` enum:

```text
CREATED <-> IN_PROGRESS <-> READY -> COLLECTED  (pickup)
                                  -> DELIVERED  (delivery)

CREATED, IN_PROGRESS or READY -> CANCELED
```

### Status Definitions
- CREATED: Order has been registered but not yet prepared
- IN_PROGRESS: Order is being prepared
- READY: Order is ready for pickup or delivery
- COLLECTED: Order has been collected by the customer
- DELIVERED: Order has been delivered to the recipient
- CANCELED: Order has been canceled before collection or delivery

### Business Rules
- An order cannot transition from COLLECTED, DELIVERED or CANCELED to any other state
- Only pickup orders can be COLLECTED, and only delivery orders can be DELIVERED
- An open order can move back one step to correct a mistake
- Status transitions must follow the defined lifecycle
- Status changes must be explicitly triggered by authorized users

### Pricing and Payment Rules
- If every line has a unit price, the total defaults to the sum of quantity × unit price; staff can change it
- With no payments, an order is UNPAID
- With payments below the total, or with no total yet, an order is PARTIALLY_PAID
- When payments equal the total, an order is PAID

---

## Relationships
- A Customer can have multiple Orders (1:N)
- A User can create and manage multiple Orders (1:N)
- An Order is associated with exactly one Customer
- An Order has one or more OrderLines (1:N)
- An OrderLine references exactly one Product
- An Order has zero or more Payments (1:N)

---

## Domain Invariants
The following invariants must always hold true:

- An Order must always have a valid status
- An Order must be associated with a Customer
- An Order must have at least one OrderLine, and each quantity must be greater than zero
- An Order must have a due date
- A delivery Order must have a delivery address
- A total price, when set, must be non-negative and not lower than the amount paid
- A Payment amount must be greater than zero

---

## Domain Boundaries
- The domain model does not handle persistence concerns
- The domain model does not include authentication or authorization logic
- The domain model does not depend on external frameworks

---

