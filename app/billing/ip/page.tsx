import { redirect } from 'next/navigation';

export default function IPBillingRedirectPage() {
    redirect('/billing/investigation?type=IP');
}
