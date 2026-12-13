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
      className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-neutral-900"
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
