# Security

## Purpose

This document describes the security considerations of the Floristería Order Management System.
It defines how authentication and authorization are handled and outlines basic security principles applied to the system.

The goal is to ensure **reasonable security for an internal business application**, without introducing unnecessary complexity.

---

## Security Scope

The system is intended for:
- Internal use only
- A small number of trusted users
- A controlled environment

As a result, security measures are **pragmatic rather than enterprise-grade**.

---

## Authentication

### Overview

The system requires authentication for every page and operation except login.

Authentication is handled outside the domain model and belongs to the infrastructure layer.

### Credentials Storage

- Accounts, passwords and sessions are managed by Supabase Auth
- Passwords are stored as secure hashes and never reach the application's tables
- Users sign in with an email address and a password
- The session is kept in cookies and checked on the server

### Access to the Application

An account alone gives no access. It also needs a row in `profiles`, which holds the name and role.
Someone who registers without permission cannot see any order.

---

## Authorization

### Roles

The system supports the following roles:
- ADMIN
- EMPLOYEE

### Authorization Rules

- All authenticated users can:
    - Create and edit orders
    - Record and remove payments
    - View the preparation list
    - View orders
    - Update order status

- ADMIN users can:
    - Manage users
    - Manage products

Authorization is enforced at the application layer.

---

## Server Security

- All pages and Server Actions except login require authentication
- Row level security is enabled without policies, so the public Supabase API cannot reach the data
- The database connection string exists only on the server
- Authorization checks are applied before executing business logic
- Input data is validated before processing

---

## Data Protection

- Sensitive data is not exposed unnecessarily in responses
- Only required fields are returned to the client
- Internal identifiers are treated as opaque values
- Only the customer data needed for the order is stored
- Photos of real orders and real customer data are never added to the repository; examples use invented data

---

## Error Handling and Information Disclosure

- Error messages do not expose internal system details
- Stack traces and internal exceptions are not returned to clients
- Error responses are standardized

---

## Threat Awareness

The system considers basic threats such as:
- Unauthorized access
- Invalid or malicious input
- Accidental data exposure

Advanced threats (e.g. DDoS, penetration attacks) are considered out of scope.

---

## Security Principles

- Least privilege
- Separation of concerns
- Secure defaults
- Defense against common mistakes rather than advanced attacks

---