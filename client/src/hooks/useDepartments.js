// Hook that loads the Met department list once (for DepartmentFilter).
import { useEffect, useState } from 'react';
import { getDepartments } from '../api/collection.js';

export function useDepartments() {
  const [departments, setDepartments] = useState([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    getDepartments()
      .then((list) => active && setDepartments(list))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, []);

  return { departments, failed };
}
