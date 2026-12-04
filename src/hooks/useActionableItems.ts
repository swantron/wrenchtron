import { useEffect, useRef, useState } from "react";
import { Vehicle } from "@/types/firestore";
import { MaintenanceLog } from "@/types/maintenance";
import { subscribeToMaintenanceLogs } from "@/lib/firebase/firestore";
import { ActionItem, calculateActionItems } from "@/utils/maintenance";
import { useAuth } from "./useAuth";

import { starterIntervals } from "@/utils/starterSchedule";

const statusRank = { overdue: 0, due_soon: 1, upcoming: 2 };

function mergeAndSort(perVehicle: Record<string, ActionItem[]>): ActionItem[] {
    const all: ActionItem[] = [];
    for (const items of Object.values(perVehicle)) {
        all.push(...items);
    }
    return all.sort((a, b) => {
        if (statusRank[a.status] !== statusRank[b.status]) {
            return statusRank[a.status] - statusRank[b.status];
        }
        const aDays = a.remainingDays ?? 9999;
        const bDays = b.remainingDays ?? 9999;
        return aDays - bDays;
    });
}

export function useActionableItems(vehicles: Vehicle[]) {
    const { user } = useAuth();
    const [items, setItems] = useState<ActionItem[]>([]);
    const [loading, setLoading] = useState(true);

    // Per-vehicle item cache — updated individually so one vehicle's log
    // change doesn't recalculate every other vehicle.
    const perVehicleRef = useRef<Record<string, ActionItem[]>>({});
    const vehicleCount = vehicles.length;

    useEffect(() => {
        if (!user || vehicleCount === 0) {
            const timer = setTimeout(() => {
                perVehicleRef.current = {};
                setItems([]);
                setLoading(false);
            }, 0);
            return () => clearTimeout(timer);
        }

        const vehicleLogs: Record<string, MaintenanceLog[]> = {};
        const unsubscribes: (() => void)[] = [];
        let receivedCount = 0;

        vehicles.forEach((vehicle) => {
            if (!vehicle.id) return;

            const unsub = subscribeToMaintenanceLogs(
                user.uid,
                vehicle.id,
                (logs) => {
                    vehicleLogs[vehicle.id!] = logs;

                    // Recalculate only this vehicle's items
                    const vehicleWithDefaults = {
                        ...vehicle,
                        serviceIntervals: (vehicle.serviceIntervals && vehicle.serviceIntervals.length > 0)
                            ? vehicle.serviceIntervals
                            : starterIntervals(vehicle),
                    };
                    perVehicleRef.current[vehicle.id!] = calculateActionItems(vehicleWithDefaults, logs);

                    receivedCount++;
                    if (receivedCount >= vehicleCount) {
                        setLoading(false);
                    }
                    setItems(mergeAndSort(perVehicleRef.current));
                },
                (error) => {
                    console.error(`Error fetching logs for ${vehicle.name}:`, error);
                }
            );
            unsubscribes.push(unsub);
        });

        return () => {
            unsubscribes.forEach((unsub) => unsub());
        };
    // vehicleCount (primitive) intentionally replaces vehicles (object reference) to avoid
    // re-subscribing on every Firestore update that doesn't change the vehicle list size.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user, vehicleCount]);

    return { items, loading };
}
