import { useEffect, useRef, useState } from 'react';
import { debounce } from '../utils/debounce';

export function useDebouncedSearch(delay = 300) {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');

  const updateDebounced = useRef(debounce(setDebounced, delay)).current;

  useEffect(() => {
    updateDebounced(query);
  }, [query, updateDebounced]);

  return {
    query,
    setQuery,
    debounced,
  };
}