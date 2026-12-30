'use client';
import Checkout,{type Pricing} from '../../checkout/Checkout';
import {usePreviewBag} from '@/components/usePreviewBag';

export default function PreviewCheckout({pricing}:{pricing:Pricing}){
 const {items,ready,updateQty}=usePreviewBag();
 return <Checkout pricing={pricing} preview={{items,ready,updateQty}}/>;
}
