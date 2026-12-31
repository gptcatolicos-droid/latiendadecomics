// Launch the 2027 commercial series early. Actual creation dates are unchanged.
export function orderSeries(now=new Date()){
  return Math.max(2027,Number(new Intl.DateTimeFormat('en',{timeZone:'America/Bogota',year:'numeric'}).format(now)))
}

export const nextOrderNumberSql = `
  INSERT INTO order_number_sequences (year,next_value)
  SELECT $1, GREATEST(9502, COALESCE(MAX(substring(order_number FROM '[0-9]+$')::bigint)+2,0))
  FROM orders WHERE order_number ~ '^LTC-[0-9]{4}-[0-9]+$'
  ON CONFLICT (year) DO UPDATE SET next_value =
    GREATEST(order_number_sequences.next_value+1,EXCLUDED.next_value)
  RETURNING next_value-1 AS value`
