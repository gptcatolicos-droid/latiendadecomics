import {getAdminSession} from '@/lib/auth';
import {redirect} from 'next/navigation';
import ShopPage from '@/components/JarvisStore';
import {catalog} from '@/modules/catalog/store';
export const dynamic='force-dynamic';
export default async function HomePage(){
 if(!await getAdminSession())redirect('/admin/login?jarvis=1');
 const products=await catalog('',24);
 return <ShopPage initial={products}/>;
}
