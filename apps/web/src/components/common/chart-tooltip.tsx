interface Props {
  title: string;
  rows: { name: string; value: string | number; color?: string }[];
}

/** Khung hiện khi rê hay chạm vào biểu đồ. Tên đi kèm ô màu, nên không phải nhớ màu nào là gì. */
export function ChartTooltip({ title, rows }: Props) {
  return (
    <div className="rounded-md border border-border bg-surface px-3 py-2 text-small shadow-md">
      <p className="text-text-muted">{title}</p>
      {rows.map(({ name, value, color }) => (
        <p key={name} className="mt-1 flex items-center gap-2">
          {color ? <span className="size-3 rounded-sm" style={{ background: color }} /> : null}
          {name}
          <span className="ms-auto ps-3 font-semibold">{value}</span>
        </p>
      ))}
    </div>
  );
}
