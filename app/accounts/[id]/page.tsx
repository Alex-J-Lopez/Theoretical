import { AccountDetailView } from '@/components/accounts/AccountDetailView';

/** Account detail route — balance, CSV import, and full transaction history. */
export default async function AccountDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AccountDetailView accountId={id} />;
}
