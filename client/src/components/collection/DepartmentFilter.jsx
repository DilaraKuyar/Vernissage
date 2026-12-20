// Drop-down to filter the search by Met department. The page gives the list with props.
export default function DepartmentFilter({
  departments = [],
  value = '',
  onChange,
  disabled = false,
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value ? Number(e.target.value) : '')}
      aria-label="Filter by department"
      disabled={disabled}
      className="rounded-lg border border-ink/20 bg-cream px-3 py-2 text-base text-ink transition-colors focus:border-brass focus:outline-2 focus:outline-offset-0 focus:outline-brass disabled:cursor-not-allowed disabled:opacity-50"
    >
      <option value="">{disabled ? 'Departments unavailable' : 'All departments'}</option>
      {departments.map((d) => (
        <option key={d.departmentId} value={d.departmentId}>
          {d.displayName}
        </option>
      ))}
    </select>
  );
}
