import IPBillForm from '@/app/components/billing/IPBillForm';

export default function IPBillingPage({
  params,
}: {
  params: { admissionId: string };
}) {
  return <IPBillForm admissionId={params.admissionId} />;
}

