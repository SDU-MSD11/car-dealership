-- Initial schema. Business invariants live here, not only in the services.
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE users (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name                text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 100),
  email               text NOT NULL CHECK (length(email) BETWEEN 3 AND 254),
  password_hash       text NOT NULL,
  phone               text CHECK (phone IS NULL OR length(phone) <= 32),
  licence_valid_until smallint CHECK (licence_valid_until IS NULL OR licence_valid_until BETWEEN 2000 AND 2100),
  points              integer NOT NULL DEFAULT 0 CHECK (points >= 0),
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_lower_key ON users (lower(email));

CREATE TABLE sessions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_idx ON sessions (user_id);

CREATE TABLE password_resets (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash  text NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts   integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  used_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX password_resets_user_idx ON password_resets (user_id);

CREATE TABLE user_settings (
  user_id          uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  return_reminders boolean NOT NULL DEFAULT true,
  offers           boolean NOT NULL DEFAULT false,
  text_size        text NOT NULL DEFAULT 'normal' CHECK (text_size IN ('normal', 'large', 'extraLarge')),
  high_contrast    boolean NOT NULL DEFAULT false,
  language         text NOT NULL DEFAULT 'en' CHECK (language IN ('en'))
);

CREATE TABLE payment_cards (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  brand      text NOT NULL CHECK (brand IN ('Visa', 'Mastercard', 'Card')),
  last4      text NOT NULL CHECK (last4 ~ '^[0-9]{4}$'),
  exp_month  smallint NOT NULL CHECK (exp_month BETWEEN 1 AND 12),
  exp_year   smallint NOT NULL CHECK (exp_year BETWEEN 2000 AND 2100),
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payment_cards_user_idx ON payment_cards (user_id);
CREATE UNIQUE INDEX payment_cards_one_default ON payment_cards (user_id) WHERE is_default;

CREATE TABLE zones (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name      text NOT NULL UNIQUE,
  place     text NOT NULL,
  latitude  double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180)
);

CREATE TABLE cars (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  maker         text NOT NULL,
  model         text NOT NULL,
  plate         text NOT NULL UNIQUE,
  price_per_day integer NOT NULL CHECK (price_per_day > 0),
  seats         smallint NOT NULL CHECK (seats BETWEEN 1 AND 9),
  fuel          text NOT NULL CHECK (fuel IN ('petrol', 'diesel', 'electric', 'hybrid')),
  transmission  text NOT NULL CHECK (transmission IN ('Manual', 'Automatic')),
  large_bags    smallint NOT NULL CHECK (large_bags >= 0),
  size          text NOT NULL CHECK (size IN ('small', 'medium', 'large')),
  illustration  text NOT NULL CHECK (illustration IN ('blue', 'white', 'dark')),
  description   text NOT NULL,
  latitude      double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude     double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  zone_id       uuid NOT NULL REFERENCES zones(id)
);
CREATE INDEX cars_zone_idx ON cars (zone_id);

CREATE TABLE rewards (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind         text NOT NULL UNIQUE CHECK (kind IN ('discount50', 'biggerCar', 'freeDay')),
  title        text NOT NULL,
  subtitle     text NOT NULL,
  cost         integer NOT NULL CHECK (cost > 0),
  illustration text NOT NULL CHECK (illustration IN ('tag', 'white', 'dark'))
);

CREATE SEQUENCE booking_number_seq START WITH 20418;

CREATE TABLE bookings (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  number          text NOT NULL UNIQUE DEFAULT ('RK-' || nextval('booking_number_seq')),
  user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  car_id          uuid NOT NULL REFERENCES cars(id),
  status          text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'returned')),
  pickup_zone_id  uuid NOT NULL REFERENCES zones(id),
  dropoff_zone_id uuid NOT NULL REFERENCES zones(id),
  pickup_at       timestamptz NOT NULL,
  return_at       timestamptz NOT NULL,
  returned_at     timestamptz,
  days            integer NOT NULL CHECK (days BETWEEN 1 AND 30),
  price_per_day   integer NOT NULL CHECK (price_per_day > 0),
  subtotal        integer NOT NULL CHECK (subtotal >= 0),
  discount        integer NOT NULL DEFAULT 0 CHECK (discount >= 0),
  total           integer NOT NULL CHECK (total >= 0),
  extra_to_pay    integer NOT NULL DEFAULT 0 CHECK (extra_to_pay >= 0),
  card_brand      text NOT NULL,
  card_last4      text NOT NULL CHECK (card_last4 ~ '^[0-9]{4}$'),
  paid_at         timestamptz NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT bookings_range_valid CHECK (return_at > pickup_at),
  CONSTRAINT bookings_discount_le_subtotal CHECK (discount <= subtotal),
  CONSTRAINT bookings_returned_consistent CHECK ((status = 'returned') = (returned_at IS NOT NULL)),
  -- A car cannot have two overlapping active bookings, even under concurrency.
  CONSTRAINT bookings_no_overlap EXCLUDE USING gist (
    car_id WITH =,
    tstzrange(pickup_at, return_at) WITH &&
  ) WHERE (status = 'active')
);
-- A user can have only one active booking.
CREATE UNIQUE INDEX bookings_one_active_per_user ON bookings (user_id) WHERE status = 'active';
CREATE INDEX bookings_user_idx ON bookings (user_id);
CREATE INDEX bookings_car_active_idx ON bookings (car_id) WHERE status = 'active';

CREATE TABLE user_rewards (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seq                 bigint GENERATED ALWAYS AS IDENTITY, -- stable "oldest first" ordering
  user_id             uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reward_id           uuid NOT NULL REFERENCES rewards(id),
  redeemed_at         timestamptz NOT NULL DEFAULT now(),
  consumed_booking_id uuid REFERENCES bookings(id) ON DELETE SET NULL,
  consumed_at         timestamptz
);
CREATE INDEX user_rewards_user_idx ON user_rewards (user_id, seq);

CREATE TABLE support_messages (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid REFERENCES users(id) ON DELETE SET NULL,
  name           text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 100),
  email          text NOT NULL CHECK (length(email) <= 254),
  booking_number text CHECK (booking_number IS NULL OR booking_number ~ '^RK-[0-9]{4,10}$'),
  message        text NOT NULL CHECK (length(btrim(message)) BETWEEN 1 AND 2000),
  created_at     timestamptz NOT NULL DEFAULT now()
);
