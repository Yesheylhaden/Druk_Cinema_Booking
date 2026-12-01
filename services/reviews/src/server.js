import {service,wrap,authenticate,failure} from '../../common/http.js';

const {app,pool,start}=service('reviews');
const movieId=value=>/^[1-9]\d*$/.test(String(value))&&Number.isSafeInteger(Number(value));

app.get('/api/reviews/summary/:movieId',wrap(async(req,res)=>{
 if(!movieId(req.params.movieId))throw failure(400,'Movie ID must be a positive integer.');
 const {rows}=await pool.query('SELECT COUNT(*)::int AS count,COALESCE(ROUND(AVG(rating)::numeric,2),0) AS average FROM reviews.movie_reviews WHERE movie_id=$1',[Number(req.params.movieId)]);
 res.json({movieId:Number(req.params.movieId),reviewCount:rows[0].count,averageRating:Number(rows[0].average)});
}));
app.get('/api/reviews/mine',authenticate(),wrap(async(req,res)=>{
 const {rows}=await pool.query('SELECT id,movie_id AS "movieId",rating,body,created_at AS "createdAt",updated_at AS "updatedAt" FROM reviews.movie_reviews WHERE user_id=$1 ORDER BY updated_at DESC LIMIT 200',[req.account.id]);
 res.json(rows);
}));
app.get('/api/reviews',wrap(async(req,res)=>{
 if(req.query.movieId!==undefined&&!movieId(req.query.movieId))throw failure(400,'Movie ID must be a positive integer.');
 const values=req.query.movieId===undefined?[]:[Number(req.query.movieId)];
 const {rows}=await pool.query(`SELECT r.id,r.movie_id AS "movieId",r.rating,r.body,r.created_at AS "createdAt",r.updated_at AS "updatedAt"
   FROM reviews.movie_reviews r ${values.length?'WHERE r.movie_id=$1':''} ORDER BY r.created_at DESC LIMIT 200`,values);
 res.json(rows);
}));
app.post('/api/reviews',authenticate(),wrap(async(req,res)=>{
 const {movieId:id,rating,body=''}=req.body||{};
 if(!movieId(id)||!Number.isInteger(rating)||rating<1||rating>5||typeof body!=='string'||body.trim().length>2000)throw failure(400,'Provide a movie ID, a 1–5 rating, and a review up to 2,000 characters.');
 const {rows}=await pool.query(`INSERT INTO reviews.movie_reviews(movie_id,user_id,rating,body) VALUES($1,$2,$3,$4)
  ON CONFLICT(movie_id,user_id) DO UPDATE SET rating=EXCLUDED.rating,body=EXCLUDED.body,updated_at=NOW()
  RETURNING id,movie_id AS "movieId",rating,body,created_at AS "createdAt",updated_at AS "updatedAt"`,[Number(id),req.account.id,rating,body.trim()]);
 res.status(201).json(rows[0]);
}));
start();
