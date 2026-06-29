import { getCurrentMonthBudget } from '@/lib/actual';

export async function GET() {
  try {
    const budget = await getCurrentMonthBudget();
    return Response.json(budget);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to load budget';
    return Response.json({ error: message }, { status: 500 });
  }
}
