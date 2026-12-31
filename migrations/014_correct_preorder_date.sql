-- Keep any newer edit by the shop owner.
UPDATE products SET preventa_launch_date='2027-03-03', updated_at=NOW()
WHERE id='ba5f7863-3f7c-409d-abb6-20bf48954e5c'
  AND preventa_launch_date='12027-03-03' AND preventa_enabled;
