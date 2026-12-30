import { options } from "@/modules/payments/gateways";
export const dynamic = "force-dynamic";
export function GET() {
  return Response.json(options());
}
