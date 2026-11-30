ALTER TABLE "products"
ADD CONSTRAINT "products_stock_nonnegative_check" CHECK ("stock" >= 0);

CREATE FUNCTION reject_stock_movement_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Stock movement records are immutable';
END;
$$;

CREATE TRIGGER stock_movements_immutable
BEFORE UPDATE OR DELETE ON "stock_movements"
FOR EACH ROW
EXECUTE FUNCTION reject_stock_movement_mutation();
