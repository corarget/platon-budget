export const HOURLY_EUR = 3;

export function monthForecast(recordedMinutes: number, asOf: string) {
 if(!Number.isFinite(recordedMinutes)||recordedMinutes<=0)return null;
 const [year, month, day] = asOf.split('-').map(Number);
 const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
 if(!Number.isInteger(day)||day<1||day>daysInMonth||!Number.isFinite(daysInMonth))return null;
 const projected = recordedMinutes / day * daysInMonth;
 return {minutes:Math.round(projected), eur:Math.round(projected * HOURLY_EUR / 60 * 100) / 100};
}
