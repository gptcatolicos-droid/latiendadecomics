import {requireAdmin} from '@/lib/auth';
import {NextRequest} from 'next/server';
import {answer} from '@/modules/catalog/answer';
export async function POST(req:NextRequest){
  return (await requireAdmin(req)) || answer(req);
}
