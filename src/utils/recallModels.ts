/**
 * Names to try, in order, when looking a model up at NHTSA. Their list isn't
 * consistent about weight classes: it has "Transit" but "Silverado 2500", and
 * "F-250 SD". The name as typed always goes first.
 */
export function recallModelNames(model: string): string[] {
  const typed = model.trim();
  const noDuty = typed.replace(/[\s-]+(HD|SD|Super Duty)$/i, "");
  const noWeight = noDuty.replace(/[\s-]+(150|250|350|450|500|550|700|[1-5]500)$/, "");
  const names = [typed, noDuty];
  // An F-250 without its number is just "F", which isn't a model
  if (/^F-?[2-6]50$/i.test(noDuty)) names.push(`F-${noDuty.slice(-3)} SD`);
  else if (noWeight.length > 1) names.push(noWeight);
  return [...new Set(names)];
}
