// Superintendencia Financiera de Colombia. Check the validity interval, including weekends.
export async function officialTrm(): Promise<number | null> {
  const day = new Intl.DateTimeFormat('sv-SE', {timeZone:'America/Bogota'}).format(new Date());
  const date = day+'T00:00:00.000';
  const params = new URLSearchParams({$where:`vigenciadesde <= '${date}' AND vigenciahasta >= '${date}'`,$limit:'1'});
  try {
    const response = await fetch('https://www.datos.gov.co/resource/32sa-8pi3.json?'+params, {
      next:{revalidate:3600},signal:AbortSignal.timeout(5000)
    });
    if (!response.ok) return null;
    const [row] = await response.json();
    const rate = Number(row?.valor);
    if (!(row?.vigenciadesde?.slice(0,10)<=day && row?.vigenciahasta?.slice(0,10)>=day && Number.isFinite(rate) && rate>0)) return null;
    return rate;
  } catch { return null; }
}
