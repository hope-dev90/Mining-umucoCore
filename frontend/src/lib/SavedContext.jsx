import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiFetch, apiJson } from '../shared/config/api';
import { useAuth } from '../shared/contexts/AuthContext';

// Saved items reuse UmucoCore's shared /api/saved service. Mining items use
// `mining_*` item types so they never clash with heritage items of the same id.
const SavedContext = createContext(null);
const key = (type, id) => `${type}:${id}`;

export function SavedProvider({ children }) {
  const { user } = useAuth();
  const [items, setItems] = useState([]);

  const refresh = useCallback(async () => {
    if (!user) { setItems([]); return; }
    try {
      const res = await apiJson('/api/saved');
      setItems((res.items || []).filter((i) => String(i.item_type).startsWith('mining_')));
    } catch {
      setItems([]);
    }
  }, [user]);

  useEffect(() => { refresh(); }, [refresh]);

  const savedKeys = useMemo(() => new Set(items.map((i) => key(i.item_type, i.item_id))), [items]);

  const toggle = useCallback(async ({ type, id, title, subtitle, slug, path }) => {
    const itemType = `mining_${type}`;
    if (savedKeys.has(key(itemType, id))) {
      await apiFetch(`/api/saved/${id}?type=${encodeURIComponent(itemType)}`, { method: 'DELETE' });
    } else {
      await apiFetch('/api/saved', {
        method: 'POST',
        body: JSON.stringify({
          itemType, itemId: id, itemTitle: title, itemSubtitle: subtitle,
          itemMeta: { platform: 'mining', slug, path },
        }),
      });
    }
    await refresh();
  }, [savedKeys, refresh]);

  const isSaved = useCallback((type, id) => savedKeys.has(key(`mining_${type}`, id)), [savedKeys]);

  const value = useMemo(() => ({ items, isSaved, toggle, refresh }), [items, isSaved, toggle, refresh]);
  return <SavedContext.Provider value={value}>{children}</SavedContext.Provider>;
}

export const useSaved = () => useContext(SavedContext);
