import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from 'app/components/ui/select';

type WikiSelectProps<Value extends string | number> = {
  label: string;
  value: Value;
  options: readonly { value: Value; label: string }[];
  onValueChange: (value: Value) => void;
};

export const WikiSelect = <Value extends string | number>({
  label,
  value,
  options,
  onValueChange,
}: WikiSelectProps<Value>) => {
  return (
    <div className="flex items-center gap-2">
      <span
        aria-hidden="true"
        className="text-sm font-medium"
      >
        {label}
      </span>
      <Select
        value={value}
        onValueChange={onValueChange}
      >
        <SelectTrigger
          size="sm"
          aria-label={label}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value}
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};
