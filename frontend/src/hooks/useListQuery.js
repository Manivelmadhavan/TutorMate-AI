import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DEFAULT_PAGE_SIZE } from '../lib/constants';

export function useListQuery() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(params.get('pageSize')) || DEFAULT_PAGE_SIZE));
  const setPage = useCallback((value) => setParams((prev) => { const next = new URLSearchParams(prev); if (value <= 1) next.delete('page'); else next.set('page', String(value)); return next; }), [setParams]);
  const setPageSize = useCallback((value) => setParams((prev) => { const next = new URLSearchParams(prev); next.delete('page'); if (value === DEFAULT_PAGE_SIZE) next.delete('pageSize'); else next.set('pageSize', String(value)); return next; }), [setParams]);
  const setFilter = useCallback((key, value) => setParams((prev) => { const next = new URLSearchParams(prev); next.delete('page'); if (value == null || value === '') next.delete(key); else next.set(key, String(value)); return next; }), [setParams]);
  return { params, setParams, page, pageSize, setPage, setPageSize, setFilter };
}
