import { useEffect, useMemo, useState } from 'react';
import type { Question } from '../types/exam';
import { loadPyqQuestions, type PyqIndex } from './pyq';

export function toggleIn<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

/** Load question bodies for a list of ids; loading is derived from the request key (no setState in effect body). */
export function usePyqQuestions(index: PyqIndex, ids: string[]) {
  const key = useMemo(() => ids.join(','), [ids]);
  const [state, setState] = useState<{ key: string; questions: Question[]; error: string | null }>({
    key: '',
    questions: [],
    error: null,
  });
  useEffect(() => {
    if (!key) return;
    let alive = true;
    loadPyqQuestions(index, key.split(','))
      .then((questions) => {
        if (alive) setState({ key, questions, error: null });
      })
      .catch((err: unknown) => {
        if (alive) setState({ key, questions: [], error: err instanceof Error ? err.message : 'Failed to load' });
      });
    return () => {
      alive = false;
    };
  }, [index, key]);
  const ready = !key || state.key === key;
  return {
    questions: ready && key ? state.questions : [],
    loading: !ready,
    error: ready ? state.error : null,
  };
}
