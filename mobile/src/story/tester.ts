type Evidence = { signedAppTransactionIOS?: string | null; status: string };
type Status = { id: string; allowed: boolean };

// Keep the signed transaction in memory only while tester access is granted.
export async function resolveTester(evidence: Evidence, lookup: (token: string) => Promise<Status>) {
  const token = evidence.signedAppTransactionIOS;
  if (!token || evidence.status === 'unlicensed') throw new Error('Missing app evidence');
  const result = await lookup(token);
  if (typeof result?.id !== 'string' || !/^[PS](-[A-F0-9]{4}){5}$/.test(result.id) ||
      typeof result.allowed !== 'boolean') throw new Error('Invalid tester status');
  return { status: { id: result.id, allowed: result.allowed }, token: result.allowed ? token : null };
}
