import type { ConversationSearchResult } from "../../../../../shared/types";

export interface SearchState {
  query: string;
  results: ConversationSearchResult[];
  isSearching: boolean;
}