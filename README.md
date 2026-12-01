## Backend 
docker compose up -d
## Frontend
npm run dev
git push origin frontend

## Booking gRPC

The Booking service also exposes `BookingService` over gRPC on `localhost:50052`. Its Protocol Buffers contract is [`proto/druk/cinema/booking/v1/booking.proto`](proto/druk/cinema/booking/v1/booking.proto). Send the existing `druk_session` cookie as gRPC metadata named `cookie` for authenticated calls.

Independent-service architecture, setup, API contracts, and the 20-service mapping: [Microservices guide](docs/microservices.md).
