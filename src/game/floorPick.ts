let picker: ((nx: number, ny: number) => void) | null = null;

export function setFloorPicker(fn: ((nx: number, ny: number) => void) | null) {
  picker = fn;
}

export function pickFloor(nx: number, ny: number) {
  picker?.(nx, ny);
}
