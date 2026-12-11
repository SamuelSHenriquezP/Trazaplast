export const GROSS_INCOME_DISCLAIMER =
  'Ingreso bruto estimado (peso × precio/kg de referencia). No equivale a ganancia neta: no descuenta transporte, tiempo de recolección ni acondicionamiento.';

export const DEMO_DATA_DISCLAIMER =
  'Entorno de Demostración Local: compradores, precios en COP y registros iniciales son datos demostrativos claramente separados de operaciones reales.';

const copFormatter = new Intl.NumberFormat('es-CO', {
  maximumFractionDigits: 0,
});

const kgFormatter = new Intl.NumberFormat('es-CO', {
  maximumFractionDigits: 1,
});

export function formatCop(amount: number): string {
  return `$${copFormatter.format(Math.round(amount))} COP`;
}

export function formatKg(kg: number): string {
  return `${kgFormatter.format(kg)} kg`;
}

export function calculateEstimatedGrossCop(
  weightKg: number,
  pricePerKgCop: number,
): number {
  if (weightKg <= 0 || pricePerKgCop <= 0) return 0;
  return Math.round(weightKg * pricePerKgCop);
}
