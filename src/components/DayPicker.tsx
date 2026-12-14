import { IconCalendar } from './Icons';
import { fromInputDate, toInputDate } from '../lib/format';

interface DayPickerProps {
  day: Date;
  onChange: (next: Date) => void;
  note?: string;
}

export default function DayPicker({ day, onChange, note }: DayPickerProps) {
  return (
    <div className="date-pill" title={note}>
      <IconCalendar />
      <input
        type="date"
        value={toInputDate(day)}
        max={toInputDate(new Date())}
        onChange={(event) => {
          if (event.target.value) onChange(fromInputDate(event.target.value));
        }}
        aria-label="Report date"
      />
    </div>
  );
}
