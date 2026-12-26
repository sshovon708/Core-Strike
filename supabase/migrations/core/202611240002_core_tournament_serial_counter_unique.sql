-- Repair existing installations where the serial counter table was created
-- without a unique constraint on category.
create unique index if not exists tournament_category_serial_counters_category_unique
  on private.tournament_category_serial_counters (category);
