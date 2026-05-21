import { useState, useRef, useMemo, useCallback } from "react";
import type { ConversationSearchResult } from "../../shared/types";
import { debounce } from "../components/ai/workspace/search/searchHelpers";

interface UseAIWorkspaceSearchOptions {
  effectiveWorkspaceId: number | null;
}

export function useAIWorkspaceSearch({
  effectiveWorkspaceId,
}: UseAIWorkspaceSearchOptions) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<ConversationSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const searchRequestIdRef = useRef(0);

  const debouncedSearch = useMemo(
    () =>
      debounce(async (query: string, workspaceId: number | null) => {
        const requestId = ++searchRequestIdRef.current;
        const results = await window.workspace.aiConversation.search(workspaceId, query);
        if (requestId !== searchRequestIdRef.current) return;
        setSearchResults(results);
        setIsSearching(false);
      }, 250),
    []
  );

  const handleSearchInput = useCallback(
    (query: string) => {
      setSearchQuery(query);
      if (!query.trim()) {
        setSearchResults([]);
        setIsSearching(false);
        return;
      }
      setIsSearching(true);
      debouncedSearch(query, effectiveWorkspaceId);
    },
    [effectiveWorkspaceId, debouncedSearch]
  );

  const clearSearch = useCallback(() => {
    setSearchQuery("");
    setSearchResults([]);
    setIsSearching(false);
  }, []);

  return {
    searchQuery,
    searchResults,
    isSearching,
    handleSearchInput,
    clearSearch,
  };
}