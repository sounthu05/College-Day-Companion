import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { formatDate, parseDateString, toDateString, todayDateString } from "../utils/dateUtils";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Calendar-style date picker. `value` / `onChange` use "YYYY-MM-DD" strings.
function DatePicker({ value, onChange, placeholder = "Select date" }) {
  const rootRef = useRef(null);
  const [open, setOpen] = useState(false);

  const selected = parseDateString(value);
  const todayParts = parseDateString(todayDateString());

  const [view, setView] = useState(() => ({
    year: (selected || todayParts).year,
    monthIndex: (selected || todayParts).monthIndex,
  }));

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return undefined;

    function handlePointer(event) {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    function handleKey(event) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  function toggleOpen() {
    if (!open) {
      const base = selected || todayParts;
      setView({ year: base.year, monthIndex: base.monthIndex });
    }
    setOpen((old) => !old);
  }

  function shiftMonth(delta) {
    setView((old) => {
      const total = old.year * 12 + old.monthIndex + delta;
      return { year: Math.floor(total / 12), monthIndex: ((total % 12) + 12) % 12 };
    });
  }

  function pick(day) {
    onChange(toDateString(view.year, view.monthIndex, day));
    setOpen(false);
  }

  const years = useMemo(() => {
    const current = todayParts.year;
    const start = Math.min(current - 1, view.year);
    const end = Math.max(current + 10, view.year);
    const list = [];
    for (let year = start; year <= end; year += 1) list.push(year);
    return list;
  }, [todayParts.year, view.year]);

  // Monday-first grid.
  const firstWeekday =
    (new Date(view.year, view.monthIndex, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(view.year, view.monthIndex + 1, 0).getDate();
  const cells = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];

  const isSelected = (day) =>
    selected &&
    selected.year === view.year &&
    selected.monthIndex === view.monthIndex &&
    selected.day === day;

  const isToday = (day) =>
    todayParts.year === view.year &&
    todayParts.monthIndex === view.monthIndex &&
    todayParts.day === day;

  return (
    <div className="datepicker" ref={rootRef}>
      <button
        type="button"
        className={`datepicker-trigger ${value ? "" : "placeholder"}`}
        onClick={toggleOpen}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Choose reminder date"
      >
        <CalendarDays size={16} />
        <span>{value ? formatDate(value) : placeholder}</span>
      </button>

      {open && (
        <div className="datepicker-popover" role="dialog" aria-label="Choose date">
          <div className="dp-header">
            <button
              type="button"
              className="dp-nav"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
            >
              <ChevronLeft size={18} />
            </button>

            <div className="dp-selects">
              <select
                value={view.monthIndex}
                onChange={(event) =>
                  setView((old) => ({
                    ...old,
                    monthIndex: Number(event.target.value),
                  }))
                }
                aria-label="Month"
              >
                {MONTHS.map((month, index) => (
                  <option key={month} value={index}>
                    {month}
                  </option>
                ))}
              </select>

              <select
                value={view.year}
                onChange={(event) =>
                  setView((old) => ({ ...old, year: Number(event.target.value) }))
                }
                aria-label="Year"
              >
                {years.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="dp-nav"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="dp-grid">
            {WEEKDAYS.map((day) => (
              <span className="dp-weekday" key={day}>
                {day}
              </span>
            ))}

            {cells.map((day, index) =>
              day === null ? (
                <span key={`blank-${index}`} />
              ) : (
                <button
                  type="button"
                  key={day}
                  className={`dp-day ${isSelected(day) ? "selected" : ""} ${
                    isToday(day) ? "today" : ""
                  }`}
                  onClick={() => pick(day)}
                  aria-label={`${day} ${MONTHS[view.monthIndex]} ${view.year}`}
                  aria-pressed={Boolean(isSelected(day))}
                >
                  {day}
                </button>
              )
            )}
          </div>

          <div className="dp-footer">
            <button
              type="button"
              className="text-link"
              onClick={() => {
                onChange(todayDateString());
                setOpen(false);
              }}
            >
              Today
            </button>
            {value && (
              <button
                type="button"
                className="text-link"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default DatePicker;
