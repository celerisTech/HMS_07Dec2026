//app\billing\op\[visitId]\page.tsx
import OPBillForm from '@/app/components/billing/OPBillForm';

export const dynamicParams = true;
export const dynamic = 'force-static';

export async function generateStaticParams() {
  return [];
}
export default function OPBillingPage({
  params,
  searchParams,
}: {
  params: { visitId: string };
  searchParams: { prescriptionId?: string };
}) {
  return <OPBillForm visitId={params.visitId} prescriptionId={searchParams.prescriptionId} />;
}