CREATE INDEX "customers_last_name_first_name_idx" ON "customers"("last_name", "first_name");

CREATE INDEX "customers_phone_idx" ON "customers"("phone");

CREATE INDEX "customers_email_idx" ON "customers"("email");

CREATE INDEX "vehicles_customer_id_idx" ON "vehicles"("customer_id");

CREATE INDEX "vehicles_vin_idx" ON "vehicles"("vin");

CREATE INDEX "vehicles_plate_number_idx" ON "vehicles"("plate_number");
