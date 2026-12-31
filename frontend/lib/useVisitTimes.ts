import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '@/lib/api';
import type { FreeTime, Visit } from '@/lib/visits';

/** The free times of a home, and the visit this person has already asked for. */
export function useVisitTimes(propertyId: string, signedIn: boolean) {
    const [times, setTimes] = useState<FreeTime[]>([]);
    const [mine, setMine] = useState<Visit | null>(null);

    const reload = useCallback(async () => {
        const [free, asked] = await Promise.allSettled([
            apiClient.client.get<FreeTime[]>(`/visits/slots/${propertyId}`),
            signedIn ? apiClient.client.get<Visit[]>('/visits/mine', { params: { property_id: propertyId } }) : Promise.reject(),
        ]);
        if (free.status === 'fulfilled') setTimes(free.value.data);
        setMine(asked.status === 'fulfilled' ? asked.value.data.find((v) => v.is_booked) ?? null : null);
    }, [propertyId, signedIn]);
    useEffect(() => { reload(); }, [reload]);

    return { times, mine, reload };
}
