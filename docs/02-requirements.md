# Requirements

## Purpose

This document defines the functional and non-functional requirements of the Floristería Order Management System.
It describes **what the system must do**, without prescribing implementation details.

---

## Functional Requirements

### FR-1: Order Creation
The system must allow authorized users to create a new order with the following information:
- Customer details (name, phone number)
- One or more order lines
- Due date and, optionally, part of the day (morning or afternoon)
- Fulfilment type: pickup in the shop or delivery
- Delivery address and recipient (delivery orders only)
- Notes (optional)
- Total price (optional when the order is created)

Each order line includes:
- Quantity and product or arrangement type
- Free-text description (flowers, colours, finish)
- Size and niche position (optional)
- Person the customer asks to make it (optional)
- Whether the customer brings the container, and whether the shop has received it
- Unit price (optional)

**Acceptance Criteria**
- All mandatory fields must be validated
- Each order must be assigned a unique identifier
- The initial order status must be set automatically
- An order must have at least one line
- An order can be saved without a price and completed later
- An existing line can be duplicated to create a similar one
- Submitting the same order twice by accident must not create two orders

---

### FR-2: Order Status Management
The system must allow authorized users to update the status of an order.

Supported statuses:
- CREATED
- IN_PROGRESS
- READY
- COLLECTED (pickup orders)
- DELIVERED (delivery orders)
- CANCELED

**Acceptance Criteria**
- Only valid status transitions are allowed
- A status set by mistake can be moved back one step while the order is still open
- The current status of an order must be visible at all times

---

### FR-3: Order Listing and Search
The system must provide a list of orders with filtering capabilities.

Supported filters:
- Due date
- Order status
- Fulfilment type
- Key words (order number, customer name, phone number, line description)

**Acceptance Criteria**
- Results must reflect the latest persisted data
- Filters must be combinable
- Each result must show the customer's name and phone number

---

### FR-4: Customer Receipt Generation

The system must generate a printable receipt for each order.

Receipt must include:
- Order identifier
- Customer name
- Due date and fulfilment type
- Order lines
- Total price, amount paid and amount pending (when the price is set)

**Acceptance Criteria**
- Receipt must be generated on demand
- Receipt format must be printable (PDF or equivalent)

---

### FR-5: User Authentication and Authorization
The system must restrict access based on user authentication and role.

Roles:
- ADMIN
- EMPLOYEE

**Acceptance Criteria**
- Only authenticated users can access the system
- Role-based access must be enforced for sensitive operations

---

### FR-6: Order Editing
The system must allow authorized users to change the details of an open order, including its lines, date, customer and price.

**Acceptance Criteria**
- Collected, delivered and canceled orders cannot be edited
- If two users edit the same order at once, the second must be warned instead of overwriting the first

---

### FR-7: Advance Payments
The system must allow authorized users to record payments received for an order, in full or in part.
Payment in advance is optional.

**Acceptance Criteria**
- An order can have zero, one or several payments
- The payment status and the amount pending are calculated, not typed in
- Payments cannot exceed the total price once it is set
- A payment recorded by mistake can be removed

---

### FR-8: Preparation List
The system must show everything that has to be prepared for a given due date.

**Acceptance Criteria**
- Quantities are totalled by product and size
- Each total can be expanded to see its order lines, with description, niche position and requested person
- Canceled, collected and delivered orders are excluded
- Lines waiting for a customer's container are highlighted
- The list is printable

---

## Non-Functional Requirements

### NFR-1: Usability
The system must be usable during high-demand periods with minimal friction.

- Simple and clear user flows
- No unnecessary steps to create or update orders

---

### NFR-2: Performance
The system must remain responsive under peak load conditions.

- Orders must not be lost or duplicated
- Partial or invalid data must not be persisted

---

### NFR-3: Reliability
The system must ensure data persistence and consistency.

- Orders must not be lost or duplicated
- Partial or invalid data must not be persisted
- An order must not be lost if the connection fails while saving; the user can retry
- Data must be backed up automatically at least once a day
- The day's orders can be printed in advance, so the shop can keep working if the connection fails

---

### NFR-4: Security
The system must implement basic security measures.

- Authentication required for all operations
- Authorization enforced via roles
- Sensitive data must not be exposed unintentionally
- Real customer data must never be used in the repository, tests or examples

---

### NFR-5: Maintainability
The system must be structured to allow future changes with minimal impact.

- Clear separation of concerns
- Readable and well-organized codebase
- Documented architecture and decisions

---

## Assumptions and Constraints

- The system is intended for internal use only
- A single physical location is supported
- Internet connectivity is available during operation

---

