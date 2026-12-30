import { getAdminSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
export const dynamic='force-dynamic';
export const metadata={title:'Jarvis · Vista privada',robots:{index:false,follow:false}};
export default async function Layout({children}:{children:React.ReactNode}) {
  if(!await getAdminSession()) redirect('/admin/login?jarvis=1');
  return children;
}
