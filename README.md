# Bitespeed Identity Reconciliation Service

## Overview

This service consolidates customer identity across multiple purchases using `email` and/or `phoneNumber`.

If multiple Contact records share either email or phoneNumber, they are linked together.  
The oldest contact is treated as **primary** and all others as **secondary**.

This implementation correctly handles:
- New contact creation
- Secondary contact creation
- Primary-to-secondary conversion
- Multiple primary merge scenarios
- Transaction safety

---

## Tech Stack

- Node.js
- Express.js
- MySQL
- Sequelize ORM

---

## Database Schema

Contact table structure:

```
{
  id: Int
  phoneNumber: String?
  email: String?
  linkedId: Int?
  linkPrecedence: "primary" | "secondary"
  createdAt: DateTime
  updatedAt: DateTime
  deletedAt: DateTime?
}
```

---

## API Endpoint

### POST `/identify`

### Request Body

```json
{
  "email": "string (optional)",
  "phoneNumber": "string (optional)"
}
```

At least one of `email` or `phoneNumber` must be provided.

---

## Response Format

```json
{
  "contact": {
    "primaryContactId": number,
    "emails": [],
    "phoneNumbers": [],
    "secondaryContactIds": []
  }
}
### Sample Response

```json
{
  "contact": {
    "primaryContactId": 1,
    "emails": ["lorraine@hillvalley.edu", "mcfly@hillvalley.edu"],
    "phoneNumbers": ["123456"],
    "secondaryContactIds": [23]
  }
}
```

- Primary email appears first in `emails`
- Primary phoneNumber appears first in `phoneNumbers`

---

## Identity Resolution Logic

1. If no existing contact matches → create new primary.
2. If matching contact exists:
   - Collect all linked contacts.
   - Determine the oldest primary.
   - Convert newer primary contacts into secondary.
   - Link all secondary records to oldest primary.
3. Insert new secondary if request contains new information.
4. Return consolidated identity.

All operations are wrapped inside a database transaction to ensure consistency.

---

## Example Complex Merge Case

### Initial State

Contact A → (email=a@example.com, phone=111)  
Contact B → (email=b@example.com, phone=222)

### Request

```json
{
  "email": "a@example.com",
  "phoneNumber": "222"
}
```

### Result

- Oldest primary preserved
- Other primary converted to secondary
- Unified contact returned
- All emails and phoneNumbers consolidated

---

## How To Run Locally

1. Install dependencies

```
npm install
```

2. Configure `.env`

```
PORT=3000
DB_NAME=bitespeed
DB_USER=root
DB_PASSWORD=your_password
DB_HOST=localhost
```

3. Start server

```
npm run dev
```

Server runs at:

```
http://localhost:3000
```

---

## Performance Considerations

Indexes added on:
- email
- phoneNumber
- linkedId

This improves lookup speed for large datasets.

---

## Design Decisions

- Oldest contact always remains primary.
- All secondary contacts link directly to primary.
- Transactions used to prevent partial updates.
- Duplicate emails and phoneNumbers are removed in response.

---

## Author

Rounak Kant