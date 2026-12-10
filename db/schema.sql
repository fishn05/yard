-- Yard PostgreSQL 16 schema

CREATE TABLE IF NOT EXISTS suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  business_type TEXT NOT NULL CHECK (business_type IN ('venue', 'equipment', 'both')),
  contact_email TEXT NOT NULL,
  city TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS venues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id UUID NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  city TEXT NOT NULL,
  address TEXT NOT NULL,
  capacity INTEGER NOT NULL CHECK (capacity > 0),
  price_per_day_centavos INTEGER NOT NULL CHECK (price_per_day_centavos > 0),
  amenities TEXT[] NOT NULL DEFAULT '{}',
  image_url TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'gardens',
  is_paused BOOLEAN NOT NULL DEFAULT FALSE,
  blocked_dates TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE venues ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'gardens';
ALTER TABLE venues ADD COLUMN IF NOT EXISTS is_paused BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE venues ADD COLUMN IF NOT EXISTS blocked_dates TEXT[] NOT NULL DEFAULT '{}';

CREATE TABLE IF NOT EXISTS equipment_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id UUID NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('chairs', 'tents', 'sound', 'lighting')),
  city TEXT NOT NULL,
  service_cities TEXT[] NOT NULL DEFAULT '{}',
  unit_label TEXT NOT NULL DEFAULT 'unit',
  min_order_quantity INTEGER NOT NULL DEFAULT 1 CHECK (min_order_quantity > 0 AND min_order_quantity <= quantity_total),
  quantity_total INTEGER NOT NULL CHECK (quantity_total > 0),
  price_per_unit_centavos INTEGER NOT NULL CHECK (price_per_unit_centavos > 0),
  image_url TEXT NOT NULL,
  is_paused BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE equipment_items ADD COLUMN IF NOT EXISTS is_paused BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_reference TEXT NOT NULL UNIQUE,
  venue_id UUID REFERENCES venues(id) ON DELETE RESTRICT,
  equipment_id UUID REFERENCES equipment_items(id) ON DELETE RESTRICT,
  event_date DATE NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  guest_count INTEGER,
  delivery_city TEXT,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  organizer_name TEXT NOT NULL,
  organizer_company TEXT,
  organizer_email TEXT NOT NULL,
  organizer_phone TEXT NOT NULL,
  notes TEXT,
  subtotal_centavos INTEGER NOT NULL CHECK (subtotal_centavos >= 0),
  commission_centavos INTEGER NOT NULL CHECK (commission_centavos >= 0),
  total_centavos INTEGER NOT NULL CHECK (total_centavos >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_bookings_exclusive_arc CHECK (
    (
      venue_id IS NOT NULL
      AND equipment_id IS NULL
      AND quantity = 1
      AND guest_count IS NOT NULL
      AND guest_count > 0
      AND delivery_city IS NULL
    )
    OR
    (
      venue_id IS NULL
      AND equipment_id IS NOT NULL
      AND quantity >= 1
      AND guest_count IS NULL
      AND delivery_city IS NOT NULL
      AND btrim(delivery_city) <> ''
    )
  ),
  CONSTRAINT chk_bookings_total_centavos CHECK (
    total_centavos = subtotal_centavos + commission_centavos
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_venue_date_confirmed
  ON bookings (venue_id, event_date)
  WHERE venue_id IS NOT NULL AND status = 'confirmed';

CREATE INDEX IF NOT EXISTS idx_bookings_equipment_date_confirmed
  ON bookings (equipment_id, event_date)
  WHERE equipment_id IS NOT NULL AND status = 'confirmed';

CREATE INDEX IF NOT EXISTS idx_venues_city_capacity
  ON venues (city, capacity);

CREATE INDEX IF NOT EXISTS idx_equipment_city_category
  ON equipment_items (city, category);

CREATE INDEX IF NOT EXISTS idx_equipment_service_cities
  ON equipment_items USING GIN (service_cities);

-- Authenticated request/quote workspace. Its row is locked for inventory mutations.
CREATE TABLE IF NOT EXISTS yard_workspace (
  id INTEGER PRIMARY KEY,
  data JSONB NOT NULL
);
