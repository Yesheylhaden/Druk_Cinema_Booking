## Backend 
docker compose up -d
## Frontend
npm run dev
git push origin frontend



## Booking gRPC

The Booking service also exposes `BookingService` over gRPC on `localhost:50052`. Its Protocol Buffers contract is [`proto/druk/cinema/booking/v1/booking.proto`](proto/druk/cinema/booking/v1/booking.proto). Send the existing `druk_session` cookie as gRPC metadata named `cookie` for authenticated calls.

Independent-service architecture, setup, API contracts, and the 20-service mapping: [Microservices guide](docs/microservices.md).

## Initial administrator account

Copy `.env.example` to `.env` (or run `npm run setup:env`), then set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`. Choose a unique password of 8–128 characters. `.env` is ignored by Git; do not put real credentials in source control.

Start the database and apply the service migrations, then provision the account once:

```sh
docker compose up -d postgres
docker compose run --rm migrate
npm run admin:provision
```

The command creates the account with the admin role and the same scrypt password hash used by normal accounts. Running it again reports that the admin already exists and leaves its password and role unchanged. If that email belongs to a non-admin account, provisioning stops with an error; use a different email or manage the account explicitly. The password is never printed or returned by an API. After setup, admins use the normal login page and land on `/admin` by default.

 ## Admin
### Email: admin@druk.local
### Password: DrukCinemaAdmin2026!

# Admin Login
- npm run admin:provision