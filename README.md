# Real-Time Collaborative Editor

A robust real-time collaborative text editor built with Node.js, Express, WebSockets, PostgreSQL, and Docker. This project implements Operational Transformation (OT) to ensure consistency across multiple concurrent document editors.

## Prerequisites

- Docker and Docker Compose
- Node.js & npm (for manual testing or running local tools)
- `wscat` for testing WebSocket (`npm install -g wscat`)

## Setup & Running the Application

1. **Clone the repository.**
2. **Environment Variables**: A `.env.example` is provided. The docker-compose automatically sets proper paths.
3. **Start with Docker**:
   ```bash
   docker-compose up --build
   ```
   The API will be available at `http://localhost:8080/api/documents`.
   The WebSocket Server will be available at `ws://localhost:8080/ws`.

## API Documentation

### 1. Create a Document
- **Endpoint**: `POST /api/documents`
- **Body**:
  ```json
  {
    "title": "My Document",
    "content": "Hello World"
  }
  ```

### 2. List Documents
- **Endpoint**: `GET /api/documents`

### 3. Get Document Details
- **Endpoint**: `GET /api/documents/:documentId`

### 4. Delete Document
- **Endpoint**: `DELETE /api/documents/:documentId`

## WebSocket Events

Connect to `/ws`.

### JOIN
```json
{
  "type": "JOIN",
  "documentId": "1234-uuid",
  "userId": "user1",
  "username": "Alice"
}
```

### OPERATION (Insert or Delete)
```json
{
  "type": "OPERATION",
  "documentId": "1234-uuid",
  "userId": "user1",
  "operation": {
    "type": "insert",
    "position": 5,
    "text": " World"
  },
  "clientVersion": 1
}
```

### CURSOR
```json
{
  "type": "CURSOR",
  "documentId": "1234-uuid",
  "userId": "user1",
  "position": 10
}
```

### LEAVE
```json
{
  "type": "LEAVE",
  "documentId": "1234-uuid",
  "userId": "user1"
}
```

## Testing WebSockets

Run the provided script to simulate concurrent modification:
```bash
npm install -g wscat # (if not installed)
chmod +x test-websocket.sh
./test-websocket.sh
```
