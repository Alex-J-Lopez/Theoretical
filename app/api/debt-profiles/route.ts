import {
  getDebtProfile,
  loadDebtProfiles,
  upsertDebtProfile,
} from '@/lib/debt-profiles';
import type { DebtKind, DebtProfile } from '@/lib/types';

/** Lists stored debt profiles merged is done client-side via tools; GET returns raw file + handy list. */
export async function GET() {
  try {
    const file = await loadDebtProfiles();
    return Response.json({
      version: file.version,
      profiles: Object.values(file.profiles),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to load debt profiles';
    return Response.json({ error: message }, { status: 500 });
  }
}

type SaveBody = {
  accountId?: string;
  accountName?: string;
  kind?: DebtKind;
  aprPercent?: number;
  plannedPaymentCents?: number;
  paymentCategoryId?: string;
  paymentCategoryName?: string;
  remainingTermMonths?: number;
};

/** Saves (upserts) a confirmed debt profile. */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as SaveBody;

    if (
      !body.accountId ||
      !body.accountName ||
      !body.kind ||
      typeof body.aprPercent !== 'number' ||
      typeof body.plannedPaymentCents !== 'number' ||
      !body.paymentCategoryId ||
      !body.paymentCategoryName
    ) {
      return Response.json(
        {
          error:
            'accountId, accountName, kind, aprPercent, plannedPaymentCents, paymentCategoryId, and paymentCategoryName are required.',
        },
        { status: 400 },
      );
    }

    if (body.kind !== 'installment' && body.kind !== 'revolving') {
      return Response.json(
        { error: 'kind must be installment or revolving.' },
        { status: 400 },
      );
    }

    if (body.aprPercent < 0 || body.plannedPaymentCents <= 0) {
      return Response.json(
        { error: 'Invalid APR or planned payment.' },
        { status: 400 },
      );
    }

    const profile: DebtProfile = {
      accountId: body.accountId,
      accountName: body.accountName,
      kind: body.kind,
      aprPercent: body.aprPercent,
      plannedPaymentCents: Math.round(body.plannedPaymentCents),
      paymentCategoryId: body.paymentCategoryId,
      paymentCategoryName: body.paymentCategoryName,
      remainingTermMonths: body.remainingTermMonths,
      updatedAt: new Date().toISOString(),
    };

    const saved = await upsertDebtProfile(profile);
    // Touch read to ensure consistency for callers that immediately re-fetch
    await getDebtProfile(saved.accountId);

    return Response.json({ ok: true, profile: saved });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to save debt profile';
    return Response.json({ error: message }, { status: 500 });
  }
}
