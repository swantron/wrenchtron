import { ServiceInterval, Vehicle, VehicleType } from "../types/firestore";
import { MaintenanceLog, MaintenanceDetails, MaintenanceType } from "../types/maintenance";

// Maintenance types that don't apply to certain vehicle categories (gas/default).
const INAPPLICABLE_BY_TYPE: Partial<Record<VehicleType, MaintenanceType[]>> = {
    mower:      ["tire_rotation", "tire_replacement", "cabin_filter", "alignment", "brake_pads", "brake_rotors"],
    snowblower: ["tire_rotation", "tire_replacement", "cabin_filter", "alignment", "brake_pads", "brake_rotors"],
    atv:        ["tire_rotation", "cabin_filter", "blade_sharpening", "blade_replacement"],
    utv:        ["tire_rotation", "cabin_filter", "blade_sharpening", "blade_replacement"],
    boat:       ["tire_rotation", "tire_replacement", "cabin_filter", "alignment", "blade_sharpening", "blade_replacement"],
    auto:       ["blade_sharpening", "blade_replacement"],
    motorcycle: ["blade_sharpening", "blade_replacement", "cabin_filter", "wiper_blades"],
};

// ICE-specific maintenance that electric vehicles don't need.
const ELECTRIC_INAPPLICABLE: MaintenanceType[] = [
    "oil_change", "spark_plugs", "air_filter", "transmission_fluid", "coolant_flush",
];

export function getInapplicableTypes(vehicle: { type: VehicleType; powertrain?: string }): MaintenanceType[] {
    const base = INAPPLICABLE_BY_TYPE[vehicle.type] ?? [];
    const electric = vehicle.powertrain === "electric" ? ELECTRIC_INAPPLICABLE : [];
    return [...new Set([...base, ...electric])];
}

export function isMaintenanceTypeApplicable(
    vehicle: { type: VehicleType; powertrain?: string },
    type: MaintenanceType,
): boolean {
    return !getInapplicableTypes(vehicle).includes(type);
}

function isIntervalInapplicable(
    interval: { name: string; targetMaintenanceType?: string },
    vehicle: { type: VehicleType; powertrain?: string }
): boolean {
    const blocked = getInapplicableTypes(vehicle);
    if (blocked.length === 0) return false;
    // A typed interval is judged by its type alone: "Cabin Air Filter" is a
    // cabin_filter, not the engine air filter an EV doesn't have
    if (interval.targetMaintenanceType) return blocked.includes(interval.targetMaintenanceType as MaintenanceType);
    const lower = interval.name.toLowerCase();
    return blocked.some(t => lower.includes(t.replace(/_/g, " ")));
}

export interface ActionItem {
    id: string;
    vehicleId: string;
    vehicleName: string;
    serviceName: string;
    /** Preferred maintenance type for "Log Service" link — use when available. */
    targetMaintenanceType?: MaintenanceType;
    status: "overdue" | "due_soon" | "upcoming";
    reason: string;
    dueDate?: Date;
    dueMileage?: number;
    remainingMiles?: number;
    remainingDays?: number;
    // Total interval lengths (for progress bar calculation)
    intervalMiles?: number;
    intervalDays?: number;
    // Projection details
    isProjected?: boolean;
    projectedDate?: Date;
    projectedMileage?: number;
    isOptional?: boolean;
    lastLog?: {
        date: Date;
        mileage: number;
        shop?: string;
        details: MaintenanceDetails;
    };
}

const STATUS_RANK = { overdue: 0, due_soon: 1, upcoming: 2 };

/** Lower sorts first: overdue vehicles, then the soonest item, then ones with nothing due. */
export function vehicleUrgency(items: ActionItem[]): number {
    if (items.length === 0) return STATUS_RANK.upcoming * 100_000 + 50_000;
    let best = items[0];
    for (const item of items) {
        if (STATUS_RANK[item.status] < STATUS_RANK[best.status]) best = item;
        else if (STATUS_RANK[item.status] === STATUS_RANK[best.status] && (item.remainingDays ?? 9999) < (best.remainingDays ?? 9999)) best = item;
    }
    return STATUS_RANK[best.status] * 100_000 + (best.remainingDays ?? 9999);
}

/** When an item is next due: whichever comes first of the calendar date and the mileage projection. */
export function nextDueDate(item: Pick<ActionItem, "dueDate" | "projectedDate">): Date | undefined {
    const { dueDate, projectedDate } = item;
    if (dueDate && projectedDate) return dueDate < projectedDate ? dueDate : projectedDate;
    return dueDate ?? projectedDate;
}

export function calculateProjectedMileage(vehicle: Vehicle): number {
    if (!vehicle.estimatedAnnualMileage || vehicle.estimatedAnnualMileage <= 0) {
        return vehicle.currentMileage;
    }

    const lastUpdateDate = vehicle.updatedAt.toDate();
    const now = new Date();
    const daysSinceUpdate = Math.max(0, (now.getTime() - lastUpdateDate.getTime()) / (1000 * 60 * 60 * 24));

    const dailyRate = vehicle.estimatedAnnualMileage / 365;
    const projectedGrowth = Math.floor(dailyRate * daysSinceUpdate);

    return vehicle.currentMileage + projectedGrowth;
}

function logsMatching(interval: ServiceInterval, logs: MaintenanceLog[]): MaintenanceLog[] {
    if (interval.targetMaintenanceType) {
        return logs.filter(log => log.maintenanceType === interval.targetMaintenanceType);
    }
    // Fall back to name-based matching
    const name = interval.name.toLowerCase();
    return logs.filter(log =>
        log.maintenanceType.replace(/_/g, " ") === name || log.notes?.toLowerCase().includes(name)
    );
}

/** The most recent log that counts for this interval, including one from the service that covers it. */
function latestLogFor(interval: ServiceInterval, vehicle: Vehicle, logs: MaintenanceLog[]): MaintenanceLog | undefined {
    const covering = interval.coveredBy
        ? vehicle.serviceIntervals?.find(i => i.id === interval.coveredBy)
        : undefined;
    return [...logsMatching(interval, logs), ...(covering ? logsMatching(covering, logs) : [])]
        .sort((a, b) => b.date.toMillis() - a.date.toMillis())[0];
}

export function calculateActionItems(
    vehicle: Vehicle,
    logs: MaintenanceLog[]
): ActionItem[] {
    if (!vehicle.serviceIntervals || vehicle.serviceIntervals.length === 0) {
        return [];
    }

    const items: ActionItem[] = [];

    for (const interval of vehicle.serviceIntervals) {
        if (isIntervalInapplicable(interval, vehicle)) continue;
        // Recalls are safety issues tracked by RecallPanel, not mileage-based maintenance
        if (interval.name.toLowerCase() === "recall") continue;

        const lastLog = latestLogFor(interval, vehicle, logs);
        const lastDate = lastLog ? lastLog.date.toDate() : vehicle.createdAt.toDate();
        const lastMileage = lastLog ? lastLog.mileage : 0;

        // Early skip: summerize/winterize recently done (handles both seasonal and month-type intervals)
        const isSummerizeOrWinterize =
            interval.targetMaintenanceType === "summerize" || interval.targetMaintenanceType === "winterize" ||
            /summerize|winterize/.test(interval.name.toLowerCase());
        if (isSummerizeOrWinterize && lastLog) {
            const lastMonth = lastDate.getMonth();
            const lastYear = lastDate.getFullYear();
            const nowYear = new Date().getFullYear();
            const doneThisYear =
                (interval.targetMaintenanceType === "summerize" || /summerize/.test(interval.name.toLowerCase()))
                    ? lastMonth >= 2 && lastMonth <= 4 && lastYear >= nowYear  // spring
                    : lastMonth >= 8 && lastMonth <= 10 && lastYear >= nowYear; // fall
            const sixMonthsAgo = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000);
            if (doneThisYear || lastDate >= sixMonthsAgo) continue;
        }

        let status: ActionItem["status"] = "upcoming";
        let reason = "";
        let dueDate: Date | undefined;
        let dueMileage: number | undefined;
        let remainingMiles: number | undefined;
        let remainingDays: number | undefined;
        let projectedDate: Date | undefined;
        let isProjected = false;

        // Current status (Projected or Actual)
        const currentMileage = calculateProjectedMileage(vehicle);
        if (currentMileage > vehicle.currentMileage) {
            isProjected = true;
        }

        // --- Component Life Logic (e.g. Tire Replacement) ---
        let baseMileage = lastMileage;
        let baseDate = lastDate;

        if (interval.isComponentBased && interval.componentInstallationType) {
            // Find MOST RECENT installation log
            const installationLog = logs
                .filter(log => log.maintenanceType === interval.componentInstallationType)
                .sort((a, b) => b.date.toMillis() - a.date.toMillis())[0];

            if (installationLog) {
                baseMileage = installationLog.mileage;
                baseDate = installationLog.date.toDate();
            }
        }

        // Count from the last service, else from the installation. 0 means no mileage
        // was recorded, so there is nothing to count from — don't assume 0 mi.
        const countFromMileage = lastMileage || baseMileage;

        // --- Result Calculation ---
        let isMileageOverdue = false;
        let isTimeOverdue = false;
        let isMileageDueSoon = false;
        let isTimeDueSoon = false;

        const usesMileage = interval.type === "mileage" || interval.type === "composite";
        const usesTime = interval.type === "time" || interval.type === "composite";

        // Mileage Trigger
        if (usesMileage && interval.mileageInterval && countFromMileage > 0) {
            dueMileage = countFromMileage + interval.mileageInterval;
            remainingMiles = dueMileage - currentMileage;
            isMileageOverdue = remainingMiles < 0;
            isMileageDueSoon = remainingMiles < 500;

            // Projection
            if (vehicle.estimatedAnnualMileage && vehicle.estimatedAnnualMileage > 0) {
                const dailyRate = vehicle.estimatedAnnualMileage / 365;
                const now = new Date();
                const daysUntilDue = remainingMiles / dailyRate;
                const projectedTime = now.getTime() + (daysUntilDue * 24 * 60 * 60 * 1000);
                const minDate = lastLog ? lastDate : now;
                projectedDate = new Date(Math.max(minDate.getTime(), projectedTime));
            }
        }

        // Total Life Mileage (Component-based)
        if (usesMileage && interval.totalLifeMileage && baseMileage > 0) {
            const lifeDueMileage = baseMileage + interval.totalLifeMileage;
            const lifeRemainingMiles = lifeDueMileage - currentMileage;
            if (lifeRemainingMiles < 0) {
                isMileageOverdue = true;
                remainingMiles = Math.min(remainingMiles ?? Infinity, lifeRemainingMiles);
            } else if (lifeRemainingMiles < 1000) {
                isMileageDueSoon = true;
                remainingMiles = Math.min(remainingMiles ?? Infinity, lifeRemainingMiles);
            }
        }

        // Time Trigger
        if (usesTime && interval.timeIntervalMonths) {
            dueDate = new Date(baseDate);
            dueDate.setMonth(dueDate.getMonth() + interval.timeIntervalMonths);
            const now = new Date();
            const diffTime = dueDate.getTime() - now.getTime();
            remainingDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            isTimeOverdue = remainingDays < 0;
            isTimeDueSoon = remainingDays < 30;
        }

        // --- Specific Month Logic ---
        if (interval.type === "month" && interval.specificMonth !== undefined) {
            const now = new Date();
            const currentYear = now.getFullYear();
            const targetMonth = interval.specificMonth; // 0-11
            const targetDate = new Date(currentYear, targetMonth, 1); // Set to the 1st of the target month

            // If the month has passed this year, move to next year
            if (now.getMonth() > targetMonth) {
                targetDate.setFullYear(currentYear + 1);
            }

            dueDate = targetDate;
            const diffTime = targetDate.getTime() - now.getTime();
            remainingDays = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

            if (now.getMonth() === targetMonth) {
                isTimeDueSoon = true;
                remainingDays = 0;
            } else if (remainingDays < 30) {
                isTimeDueSoon = true;
            }
        }

        // --- Seasonal Logic ---
        if (interval.season) {
            const now = new Date();
            const month = now.getMonth(); // 0-11

            // Season definitions ( Northern Hemisphere )
            let isSeason = false;
            if (interval.season === "spring" && month >= 2 && month <= 4) isSeason = true;
            if (interval.season === "summer" && month >= 5 && month <= 7) isSeason = true;
            if (interval.season === "fall" && month >= 8 && month <= 10) isSeason = true;
            if (interval.season === "winter" && (month === 11 || month <= 1)) isSeason = true;

            // Off-season: don't surface the item at all
            if (!isSeason) continue;

            // In-season: check if already done this season or within last 6 months
            const lastMonth = lastDate.getMonth();
            const lastYear = lastDate.getFullYear();
            const nowYear = now.getFullYear();
            let doneThisSeason = false;
            if (interval.season === "spring" && lastMonth >= 2 && lastMonth <= 4) doneThisSeason = lastYear >= nowYear;
            if (interval.season === "summer" && lastMonth >= 5 && lastMonth <= 7) doneThisSeason = lastYear >= nowYear;
            if (interval.season === "fall" && lastMonth >= 8 && lastMonth <= 10) doneThisSeason = lastYear >= nowYear;
            if (interval.season === "winter" && (lastMonth === 11 || lastMonth <= 1)) doneThisSeason = lastYear >= nowYear;
            // Also accept if done within last 6 months (handles edge cases)
            const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 6, now.getDate());
            if (doneThisSeason || lastDate >= sixMonthsAgo) continue; // recently serviced — skip

            const optionalPrefix = interval.isOptional ? "(Optional) " : "";
            status = "due_soon";
            reason = `${optionalPrefix}It is ${interval.season}, time for ${interval.name}.`;
            items.push({
                id: `${vehicle.id}-${interval.id}`,
                vehicleId: vehicle.id || "",
                vehicleName: vehicle.name,
                serviceName: interval.name,
                targetMaintenanceType: interval.targetMaintenanceType as MaintenanceType | undefined,
                status,
                reason,
                dueMileage,
                dueDate,
                remainingMiles,
                remainingDays,
                intervalMiles: interval.mileageInterval ?? interval.totalLifeMileage,
                intervalDays: interval.timeIntervalMonths ? interval.timeIntervalMonths * 30 : undefined,
                isOptional: interval.isOptional,
                lastLog: lastLog ? {
                    date: lastLog.date.toDate(),
                    mileage: lastLog.mileage,
                    shop: lastLog.shop,
                    details: lastLog.details,
                } : undefined,
            });
            continue; // Move to next interval
        }

        const optionalPrefix = interval.isOptional ? "(Optional) " : "";

        if (isMileageOverdue || isTimeOverdue) {
            status = "overdue";
            if (isMileageOverdue && isTimeOverdue) {
                reason = `${optionalPrefix}Overdue by ${Math.abs(remainingMiles!).toLocaleString()} miles and ${Math.abs(remainingDays!).toLocaleString()} days`;
            } else if (isMileageOverdue) {
                reason = `${optionalPrefix}Overdue by ${Math.abs(remainingMiles!).toLocaleString()} miles`;
            } else {
                reason = `${optionalPrefix}Overdue by ${Math.abs(remainingDays!).toLocaleString()} days`;
            }
        } else if (isMileageDueSoon || isTimeDueSoon) {
            status = "due_soon";
            if (isMileageDueSoon) {
                reason = remainingMiles === 0 ? `${optionalPrefix}Due now` : `${optionalPrefix}Due in ${remainingMiles!.toLocaleString()} miles`;
            } else {
                reason = remainingDays === 0 ? `${optionalPrefix}Due today` : `${optionalPrefix}Due in ${remainingDays!.toLocaleString()} days`;
            }
        } else if (!lastLog && countFromMileage === 0 && interval.type !== "month") {
            // Counting from the day the vehicle was added gives a date nobody
            // knows to be true, so don't offer one until it's overdue or close.
            status = "upcoming";
            reason = `${optionalPrefix}No record yet — log the last one to start tracking`;
            dueDate = undefined;
            remainingDays = undefined;
            isProjected = false;
        } else {
            status = "upcoming";
            if (remainingMiles !== undefined && remainingDays !== undefined) {
                reason = remainingMiles === 0 && remainingDays === 0
                    ? `${optionalPrefix}Due today`
                    : `${optionalPrefix}Due in ${remainingMiles.toLocaleString()} miles or ${remainingDays.toLocaleString()} days`;
            } else if (remainingMiles !== undefined) {
                reason = remainingMiles === 0 ? `${optionalPrefix}Due now` : `${optionalPrefix}Due in ${remainingMiles.toLocaleString()} miles`;
            } else if (remainingDays !== undefined) {
                reason = remainingDays === 0 ? `${optionalPrefix}Due today` : `${optionalPrefix}Due in ${remainingDays.toLocaleString()} days`;
            } else {
                reason = `${optionalPrefix}Last one has no mileage — add it to track this`;
            }
        }

        items.push({
            id: `${vehicle.id}-${interval.id}`,
            vehicleId: vehicle.id || "",
            vehicleName: vehicle.name,
            serviceName: interval.name,
            targetMaintenanceType: interval.targetMaintenanceType as MaintenanceType | undefined,
            status,
            reason,
            dueMileage,
            dueDate,
            remainingMiles,
            remainingDays,
            intervalMiles: interval.mileageInterval ?? interval.totalLifeMileage,
            intervalDays: interval.timeIntervalMonths ? interval.timeIntervalMonths * 30 : undefined,
            isProjected,
            projectedDate,
            projectedMileage: isProjected ? currentMileage : undefined,
            isOptional: interval.isOptional,
            lastLog: lastLog ? {
                date: lastLog.date.toDate(),
                mileage: lastLog.mileage,
                shop: lastLog.shop,
                details: lastLog.details,
            } : undefined,
        });
    }

    // Sort by urgency
    // Overdue > Due Soon > Upcoming
    // Within same status, sort by "percentage remaining" or just simple days/miles?
    // Simple sort: usage status rank.

    const statusRank = { overdue: 0, due_soon: 1, upcoming: 2 };

    return items.sort((a, b) => {
        if (statusRank[a.status] !== statusRank[b.status]) {
            return statusRank[a.status] - statusRank[b.status];
        }
        // If same status, maybe sort by remaining days if available?
        const aDays = a.remainingDays ?? 9999;
        const bDays = b.remainingDays ?? 9999;
        return aDays - bDays;
    });
}

export interface ScheduleEntry {
    intervalId: string;
    name: string;
    nextLabel: string;
    nextDate?: Date;
    /** Comes round every spring or fall; no date to show */
    seasonal?: boolean;
}

export function getFullSchedule(vehicle: Vehicle, logs: MaintenanceLog[]): ScheduleEntry[] {
    if (!vehicle.serviceIntervals || vehicle.serviceIntervals.length === 0) {
        return [];
    }

    const entries: ScheduleEntry[] = [];
    const now = new Date();

    for (const interval of vehicle.serviceIntervals) {
        if (isIntervalInapplicable(interval, vehicle)) continue;
        if (interval.name.toLowerCase() === "recall") continue;

        if (interval.type === "seasonal") {
            const seasonLabel = interval.season
                ? interval.season.charAt(0).toUpperCase() + interval.season.slice(1)
                : "seasonal";
            entries.push({
                intervalId: interval.id,
                name: interval.name,
                nextLabel: `Every ${seasonLabel}`,
                seasonal: true,
            });
            continue;
        }

        if (interval.type === "month" && interval.specificMonth !== undefined) {
            const targetMonth = interval.specificMonth;
            const monthName = new Date(2000, targetMonth, 1).toLocaleDateString("en-US", { month: "long" });
            let nextYear = now.getFullYear();
            if (now.getMonth() > targetMonth) {
                nextYear++;
            }
            const nextDate = new Date(nextYear, targetMonth, 1);
            entries.push({
                intervalId: interval.id,
                name: interval.name,
                nextLabel: `Next ${monthName}`,
                nextDate,
            });
            continue;
        }

        // mileage, time, composite
        const lastLog = latestLogFor(interval, vehicle, logs);
        const lastDate = lastLog ? lastLog.date.toDate() : vehicle.createdAt.toDate();
        const lastMileage = lastLog ? lastLog.mileage : 0;
        // Same rule as calculateActionItems: no logged mileage means nothing to count from
        const hasMileageBase = lastMileage > 0;

        let nextDate: Date | undefined;
        let nextLabel = "—";

        if (interval.type === "time" && interval.timeIntervalMonths) {
            nextDate = new Date(lastDate);
            nextDate.setMonth(nextDate.getMonth() + interval.timeIntervalMonths);
            nextLabel = `~${nextDate.toLocaleDateString("en-US", { month: "short", year: "numeric" })}`;
        } else if (interval.type === "mileage" && interval.mileageInterval && hasMileageBase) {
            const dueMileage = lastMileage + interval.mileageInterval;
            if (vehicle.estimatedAnnualMileage && vehicle.estimatedAnnualMileage > 0) {
                const currentMileage = calculateProjectedMileage(vehicle);
                const dailyRate = vehicle.estimatedAnnualMileage / 365;
                const daysUntilDue = (dueMileage - currentMileage) / dailyRate;
                nextDate = new Date(now.getTime() + daysUntilDue * 24 * 60 * 60 * 1000);
                nextLabel = `~${nextDate.toLocaleDateString("en-US", { month: "short", year: "numeric" })}`;
            } else {
                nextLabel = `@ ${dueMileage.toLocaleString()} mi`;
            }
        } else if (interval.type === "composite") {
            let timeNextDate: Date | undefined;
            if (interval.timeIntervalMonths) {
                timeNextDate = new Date(lastDate);
                timeNextDate.setMonth(timeNextDate.getMonth() + interval.timeIntervalMonths);
                nextDate = timeNextDate;
            }
            if (interval.mileageInterval && hasMileageBase) {
                const dueMileage = lastMileage + interval.mileageInterval;
                // Whichever limit comes first, same as nextDueDate
                if (vehicle.estimatedAnnualMileage && vehicle.estimatedAnnualMileage > 0) {
                    const daysUntilDue = (dueMileage - calculateProjectedMileage(vehicle)) / (vehicle.estimatedAnnualMileage / 365);
                    const byMiles = new Date(now.getTime() + daysUntilDue * 24 * 60 * 60 * 1000);
                    if (!timeNextDate || byMiles < timeNextDate) timeNextDate = byMiles;
                    nextDate = timeNextDate;
                }
                if (timeNextDate) {
                    nextLabel = `~${timeNextDate.toLocaleDateString("en-US", { month: "short", year: "numeric" })} or @ ${dueMileage.toLocaleString()} mi`;
                } else {
                    nextLabel = `@ ${dueMileage.toLocaleString()} mi`;
                }
            } else if (timeNextDate) {
                nextLabel = `~${timeNextDate.toLocaleDateString("en-US", { month: "short", year: "numeric" })}`;
            }
        }

        if (!lastLog) nextLabel = "No record yet";

        entries.push({ intervalId: interval.id, name: interval.name, nextLabel, nextDate });
    }

    // Entries with nextDate first (ascending), seasonal entries (no date) last
    return entries.sort((a, b) => {
        if (a.nextDate && b.nextDate) return a.nextDate.getTime() - b.nextDate.getTime();
        if (a.nextDate) return -1;
        if (b.nextDate) return 1;
        return 0;
    });
}
