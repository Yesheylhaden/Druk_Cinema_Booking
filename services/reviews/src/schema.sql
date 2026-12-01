CREATE SCHEMA IF NOT EXISTS reviews;
CREATE TABLE IF NOT EXISTS reviews.movie_reviews (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 movie_id INTEGER NOT NULL,
 user_id UUID NOT NULL,
 rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
 body TEXT NOT NULL DEFAULT '' CHECK (char_length(body) <= 2000),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 UNIQUE(movie_id,user_id)
);
CREATE INDEX IF NOT EXISTS movie_reviews_movie_created ON reviews.movie_reviews(movie_id,created_at DESC);
