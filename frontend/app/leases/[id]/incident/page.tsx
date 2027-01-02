import { redirect } from 'next/navigation';

/** Old address. Problems are reported on one form, with this lease already chosen. */
export default async function IncidentPage({ params }: { params: Promise<{ id: string }> }) {
    redirect(`/disputes/new?lease=${encodeURIComponent((await params).id)}`);
}
