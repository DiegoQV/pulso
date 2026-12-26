import { useEffect, useState } from "react";
import { CalendarDays, MapPin } from "lucide-react";
import { Product } from "./product";

const clock = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function LocalTime() {
  const [now, setNow] = useState(() => clock.format());
  useEffect(() => {
    const id = window.setInterval(() => setNow(clock.format()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="local-time">
      <time>
        {now.slice(0, 5)}
        <span>{now.slice(5)}</span>
      </time>
      <span>
        <MapPin size={12} />
        Chachapoyas · PE
      </span>
    </div>
  );
}

export function SignalHeader({ today }: { today: string }) {
  const date = new Date(today + "T12:00Z").toLocaleDateString("es-PE", {
    timeZone: "America/Lima",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const compactDate = new Date(today + "T12:00Z").toLocaleDateString("es-PE", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "America/Lima",
  });
  return (
    <div className="signal-header">
      <Product />
      <div className="signal-copy">
        <h1>Resumen del taller</h1>
        <span className="date">
          <CalendarDays size={15} />
          <time dateTime={today}>{date[0].toUpperCase() + date.slice(1)}</time>
          <time dateTime={today} className="short-date">
            {compactDate[0].toUpperCase() + compactDate.slice(1)}
          </time>
        </span>
      </div>
      <LocalTime />
    </div>
  );
}

export function Gauge({ value, total }: { value: number; total: number }) {
  const percent = total ? Math.round((value * 100) / total) : 0;
  const description = total
    ? percent + "% de las reparaciones activas"
    : "Sin reparaciones activas";
  return (
    <span
      role="img"
      className="gauge"
      title={description}
      aria-label={description}
    >
      <svg viewBox="0 0 80 80" fill="none" aria-hidden="true">
        <g transform="rotate(-90 40 40)" stroke="currentColor">
          <circle cx="40" cy="40" r="36" strokeWidth="5" opacity=".15" />
          {percent > 0 && (
            <circle
              className="gauge-fill"
              cx="40"
              cy="40"
              r="36"
              strokeWidth="5"
              strokeLinecap="round"
              pathLength="100"
              strokeDasharray={percent + " 100"}
            />
          )}
        </g>
      </svg>
      <span>{total ? percent + "%" : "—"}</span>
      <small aria-hidden>de activas</small>
    </span>
  );
}
