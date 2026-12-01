import React,{useEffect,useState} from 'react';

const API=(import.meta.env.VITE_API_URL||'').replace(/\/$/,'');
async function serviceRequest(path,options={}){
 const response=await fetch(API+path,{credentials:'include',...options,headers:{...(options.body?{'Content-Type':'application/json'}:{}),...options.headers},signal:AbortSignal.timeout(12000)});
 const data=await response.json().catch(()=>({error:`Service request failed (HTTP ${response.status}).`}));
 if(!response.ok){const error=new Error(data.error||'Service request failed.');error.status=response.status;throw error;}
 return data;
}

export function PromotionStrip({campaigns=[]}){
 if(!campaigns.length)return null;
 return <section className="promotion-strip section-wrap" aria-label="Current promotions"><p className="eyebrow"><span className="dot"/>CURRENT PROMOTIONS</p><div className="promotion-cards">{campaigns.map(campaign=><article className="promotion-card" key={campaign.id}><span className="promotion-type">{campaign.campaignType}</span><h2>{campaign.name}</h2><p>{campaign.description||'A limited-time Druk Cinema promotion.'}</p><small>Until {new Date(campaign.endsAt).toLocaleDateString('en-GB')}</small></article>)}</div></section>;
}

export function MovieReviews({movieId,user,onAuthRequired}){
 const [summary,setSummary]=useState(null),[reviews,setReviews]=useState([]),[rating,setRating]=useState('5'),[body,setBody]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 async function load(){
  const [stats,rows]=await Promise.all([serviceRequest(`/api/reviews/summary/${movieId}`),serviceRequest(`/api/reviews?movieId=${movieId}`)]);
  setSummary(stats);setReviews(rows);
 }
 useEffect(()=>{let active=true;Promise.all([serviceRequest(`/api/reviews/summary/${movieId}`),serviceRequest(`/api/reviews?movieId=${movieId}`)]).then(([stats,rows])=>{if(active){setSummary(stats);setReviews(rows);}}).catch(reason=>{if(active)setError(reason.message);});return()=>{active=false;};},[movieId]);
 async function submit(event){
  event.preventDefault();if(busy)return;setBusy(true);setError('');setNotice('');
  try{await serviceRequest('/api/reviews',{method:'POST',body:JSON.stringify({movieId:Number(movieId),rating:Number(rating),body})});setBody('');setNotice('Your rating has been saved.');await load();}
  catch(reason){setError(reason.status===401?'Sign in to submit a rating.':reason.message);}
  finally{setBusy(false);}
 }
 return <section className="movie-reviews" aria-labelledby="reviews-title"><div className="reviews-heading"><div><p className="eyebrow muted">COMMUNITY RATINGS</p><h3 id="reviews-title">Reviews &amp; ratings</h3></div>{summary&&<p className="review-average"><span aria-label="Average rating">★ {Number(summary.averageRating).toFixed(1)}</span><small>{summary.reviewCount} review{summary.reviewCount===1?'':'s'}</small></p>}</div>
  {user&&<form className="review-form" onSubmit={submit}><label>Your rating<select value={rating} onChange={event=>setRating(event.target.value)} disabled={busy}><option value="5">★★★★★ · Excellent</option><option value="4">★★★★☆ · Great</option><option value="3">★★★☆☆ · Good</option><option value="2">★★☆☆☆ · Fair</option><option value="1">★☆☆☆☆ · Poor</option></select></label><label>Your review<textarea value={body} onChange={event=>setBody(event.target.value)} maxLength={2000} rows={3} placeholder="What did you think of this movie?" disabled={busy}/></label><button className="ticket-button" type="submit" disabled={busy}>{busy?'Saving…':'Submit rating'}</button></form>}{!user&&<p className="reviews-empty">Sign in to submit a rating or review. <button className="text-button" type="button" onClick={onAuthRequired}>Log in →</button></p>}
  {notice&&<p className="review-notice" role="status">{notice}</p>}{error&&<p className="review-error" role="alert">{error}</p>}
  {reviews.length?<ul className="review-list">{reviews.map(review=><li key={review.id}><div><strong>★ {review.rating}/5</strong><time dateTime={review.createdAt}>{new Date(review.createdAt).toLocaleDateString('en-GB')}</time></div><p>{review.body||'Rating submitted without a written review.'}</p></li>)}</ul>:!error?<p className="reviews-empty">No reviews yet. Be the first to rate this movie.</p>:null}
 </section>;
}
