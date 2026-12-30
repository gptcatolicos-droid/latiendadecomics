import ShopPage from '@/components/ShopPage';
import {catalog} from '@/modules/catalog/store';
export const dynamic='force-dynamic';
export const metadata={title:'La Tienda de Comics · Libros, cómics y manga',description:'Encuentra tu próxima lectura por personaje, título o edición con Jarvis.',alternates:{canonical:'/'}};
export default async function HomePage(){
 const products=await catalog('',24);
 return <ShopPage initial={products}/>;
}
