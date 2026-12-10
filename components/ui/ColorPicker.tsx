"use client";

/** Farben zur Auswahl für Nischen und Kategorien. */
export const PICKER_COLORS = [
  "#38bdf8",
  "#a78bfa",
  "#f472b6",
  "#f59e0b",
  "#22c55e",
  "#ef4444",
  "#14b8a6",
  "#6366f1",
  "#eab308",
  "#fb923c",
];

export function ColorPicker({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  return (
    <div className="flex flex-col gap-1 text-sm">
      Farbe
      <div className="flex flex-wrap gap-1.5">
        {PICKER_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            onClick={() => onChange(color)}
            className={`h-7 w-7 rounded-full border-2 transition ${value === color ? "scale-110 border-white" : "border-transparent"}`}
            style={{ background: color }}
            aria-label={`Farbe ${color}`}
          />
        ))}
      </div>
    </div>
  );
}
