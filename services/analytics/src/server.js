import {service,wrap,authenticate,requireRole} from '../../common/http.js';

const {app,pool,start}=service('analytics');
app.use('/api/analytics',authenticate(),requireRole('admin'));
app.get('/api/analytics/overview',wrap(async(_req,res)=>{
 const [summary,statusRows,movieRows,dateRows]=await Promise.all([
  pool.query(`SELECT COUNT(*)::int AS "bookingCount",
   COUNT(*) FILTER(WHERE status='confirmed')::int AS "confirmedBookings",
   COALESCE(SUM(total) FILTER(WHERE status='confirmed' AND payment_status='paid'),0)::numeric AS "confirmedRevenue",
   COALESCE(SUM(cardinality(booked_seats)) FILTER(WHERE status='confirmed' AND payment_status='paid'),0)::int AS "ticketsSold",
   COALESCE(AVG(total) FILTER(WHERE status='confirmed' AND payment_status='paid'),0)::numeric AS "averageBookingValue",
   COUNT(*) FILTER(WHERE payment_status='demo_paid')::int AS "demoBookings"
   FROM booking.reservations`),
  pool.query('SELECT status,COUNT(*)::int AS total FROM booking.reservations GROUP BY status ORDER BY status'),
  pool.query(`SELECT COALESCE(movie_title,'Unknown movie') AS title,COUNT(*)::int AS bookings,
   COALESCE(SUM(cardinality(booked_seats)) FILTER(WHERE status='confirmed' AND payment_status='paid'),0)::int AS "ticketsSold",
   COALESCE(SUM(total) FILTER(WHERE status='confirmed' AND payment_status='paid'),0)::numeric AS "confirmedRevenue"
   FROM booking.reservations GROUP BY movie_title ORDER BY "confirmedRevenue" DESC,bookings DESC`),
  pool.query(`SELECT COALESCE(starts_at::date::text,'Undated') AS period,COUNT(*)::int AS bookings,
   COALESCE(SUM(cardinality(booked_seats)) FILTER(WHERE status='confirmed' AND payment_status='paid'),0)::int AS "ticketsSold",
   COALESCE(SUM(total) FILTER(WHERE status='confirmed' AND payment_status='paid'),0)::numeric AS "confirmedRevenue"
   FROM booking.reservations GROUP BY COALESCE(starts_at::date::text,'Undated')
   ORDER BY CASE WHEN COALESCE(starts_at::date::text,'Undated')='Undated' THEN 1 ELSE 0 END,period`)
 ]);
 const values=summary.rows[0];res.json({summary:{...values,confirmedRevenue:Number(values.confirmedRevenue),averageBookingValue:Number(values.averageBookingValue)},statusTotals:Object.fromEntries(statusRows.rows.map(row=>[row.status,row.total])),moviePerformance:movieRows.rows.map(row=>({...row,confirmedRevenue:Number(row.confirmedRevenue)})),bookingsByDate:dateRows.rows.map(row=>({...row,confirmedRevenue:Number(row.confirmedRevenue)}))});
}));
start();
